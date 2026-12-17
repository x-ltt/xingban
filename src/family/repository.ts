import { readEnvelope, type Envelope } from './encryption';

export const FAMILY_DATABASE = 'tongyu.family.private';
const storeName = 'encrypted';
const slot = 'family';

export interface Repository {
  read(): Promise<Envelope | null>;
  replace(expectedRevision: string | null, next: Envelope | null): Promise<void>;
  repair(next: Envelope): Promise<void>;
}

export class MalformedVaultError extends Error {}

function openDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('另一个页面正在使用资料库。请关闭旧页面后重试。'));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

export function createRepository(name = FAMILY_DATABASE): Repository {
  const read = async () => {
    const db = await openDatabase(name);
    try {
      return await new Promise<Envelope | null>((resolve, reject) => {
        const transaction = db.transaction(storeName);
        const request = transaction.objectStore(storeName).get(slot);
        transaction.onabort = () => reject(transaction.error);
        transaction.oncomplete = () => {
          try {
            resolve(request.result === undefined ? null : readEnvelope(request.result, 'vault'));
          } catch {
            reject(new MalformedVaultError('加密资料库的结构已损坏。可以核对备份后恢复，旧内容仍留在本机。'));
          }
        };
      });
    } finally {
      db.close();
    }
  };

  async function write(validate: (raw: unknown, store: IDBObjectStore) => void, next: Envelope | null) {
    const db = await openDatabase(name);
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.get(slot);
        let failure: unknown;
        request.onsuccess = () => {
          try {
            validate(request.result, store);
            if (next) store.put(next, slot);
            else store.delete(slot);
          } catch (error) {
            failure = error;
            transaction.abort();
          }
        };
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(failure ?? transaction.error ?? new Error('写入已中止。'));
      });
    } finally {
      db.close();
    }
  }

  return {
    read,
    async replace(expectedRevision, next) {
      await write((raw, store) => {
        const current = raw === undefined ? null : readEnvelope(raw, 'vault');
        if ((current?.revision ?? null) !== expectedRevision) {
          throw new Error('另一页已修改资料。原有资料未改动，请重新解锁后重试。');
        }
        store.delete('quarantined');
      }, next);
    },
    async repair(next) {
      await write((raw, store) => {
        if (raw === undefined) throw new Error('本机资料已经改变，请重新读取。');
        try {
          readEnvelope(raw, 'vault');
        } catch {
          // Keep only a previously encrypted payload in quarantine, never arbitrary input.
          if (
            raw &&
            typeof raw === 'object' &&
            'format' in raw &&
            raw.format === 'tongyu-encrypted' &&
            'encrypted' in raw &&
            typeof raw.encrypted === 'string' &&
            /^[A-Za-z0-9+/]{24,24000000}={0,2}$/.test(raw.encrypted)
          ) {
            store.put({ encrypted: raw.encrypted }, 'quarantined');
          }
          return;
        }
        throw new Error('现有加密资料结构正常。请解锁后合并，旧库没有覆盖。');
      }, next);
    },
  };
}
