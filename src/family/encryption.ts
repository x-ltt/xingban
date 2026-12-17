import { z } from 'zod';
import { uid } from './model';

const rounds = 600_000;
const maxEncodedBytes = 24_000_000;
const base64 = /^[A-Za-z0-9+/]+={0,2}$/;
const envelopeSchema = z
  .object({
    format: z.literal('tongyu-encrypted'),
    version: z.literal(1),
    use: z.enum(['vault', 'backup']),
    revision: z.string().uuid(),
    kdf: z.literal('PBKDF2-SHA256'),
    rounds: z.literal(rounds),
    salt: z.string().length(24).regex(base64),
    iv: z.string().length(16).regex(base64),
    algorithm: z.literal('AES-GCM-256'),
    encrypted: z.string().min(24).max(maxEncodedBytes).regex(base64),
  })
  .strict();

export type Envelope = z.infer<typeof envelopeSchema>;
export type VaultKey = { key: CryptoKey; salt: string };

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

function encode(bytes: Uint8Array) {
  let value = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    value += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(value);
}

function decode(value: string) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function authenticatedHeader(envelope: Omit<Envelope, 'encrypted'>) {
  return encoder.encode(
    JSON.stringify([
      envelope.format,
      envelope.version,
      envelope.use,
      envelope.revision,
      envelope.kdf,
      envelope.rounds,
      envelope.salt,
      envelope.iv,
      envelope.algorithm,
    ]),
  );
}

export function validatePassphrase(passphrase: string) {
  if (passphrase.trim().length < 8 || passphrase.length > 256) {
    throw new Error('请输入 8–256 个字符的口令。');
  }
}

export async function deriveVaultKey(
  passphrase: string,
  salt = encode(crypto.getRandomValues(new Uint8Array(16))),
): Promise<VaultKey> {
  validatePassphrase(passphrase);
  const bytes = decode(salt);
  if (bytes.length !== 16) throw new Error('加密头无法识别。');
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, [
    'deriveKey',
  ]);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes, iterations: rounds },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  return { key, salt };
}

export function readEnvelope(value: unknown, use: Envelope['use']): Envelope {
  const result = envelopeSchema.safeParse(value);
  if (!result.success || result.data.use !== use) {
    throw new Error(
      use === 'backup' ? '备份文件不完整或格式版本暂不支持。' : '加密资料库格式不完整或版本暂不支持。',
    );
  }
  return result.data;
}

export async function seal(key: VaultKey, use: Envelope['use'], contents: unknown): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const header = {
    format: 'tongyu-encrypted',
    version: 1,
    use,
    revision: uid(),
    kdf: 'PBKDF2-SHA256',
    rounds,
    salt: key.salt,
    iv: encode(iv),
    algorithm: 'AES-GCM-256',
  } as const;
  const bytes = encoder.encode(JSON.stringify(contents));
  if (bytes.length > maxEncodedBytes * 0.7)
    throw new DOMException('本机资料超过单次保存上限。', 'QuotaExceededError');
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: authenticatedHeader(header) },
    key.key,
    bytes,
  );
  return { ...header, encrypted: encode(new Uint8Array(encrypted)) };
}

export async function unseal(key: VaultKey, envelope: Envelope): Promise<unknown> {
  try {
    const bytes = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: decode(envelope.iv),
        additionalData: authenticatedHeader(envelope),
      },
      key.key,
      decode(envelope.encrypted),
    );
    return JSON.parse(decoder.decode(bytes));
  } catch {
    throw new Error('口令不正确，或加密内容的完整性校验未通过。原有资料未改动。');
  }
}
