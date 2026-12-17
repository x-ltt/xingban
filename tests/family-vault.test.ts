import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { createRepository } from '../src/family/repository';
import { deriveVaultKey, readEnvelope, seal, unseal } from '../src/family/encryption';
import { emptyFamily, uid } from '../src/family/model';
import { parseFamily } from '../src/family/data';
import { persistenceMessage } from '../src/family/vault';

const example = 'synthetic-passphrase';

describe('本机加密、完整性与事务', () => {
  it('T36 加密 API 只把密文、版本、派生参数和随机值交给资料库', async () => {
    const family = emptyFamily();
    family.profile.alias = 'SYNTHETIC_PROFILE_MARKER';
    const key = await deriveVaultKey(example);
    const other = await deriveVaultKey(example);
    const first = await seal(key, 'vault', family);
    const second = await seal(key, 'vault', family);
    const backup = await seal(other, 'backup', family);
    expect(first.iv).not.toBe(second.iv);
    expect(first.salt).not.toBe(backup.salt);
    expect(first.encrypted).not.toBe(second.encrypted);
    expect(JSON.stringify(first)).not.toMatch(/SYNTHETIC_PROFILE_MARKER|profile|synthetic-passphrase/);
    expect(parseFamily(await unseal(key, first))).toEqual(family);
  });

  it('T39 错误口令、修改头和密文、截断和未知版本被拒绝', async () => {
    const key = await deriveVaultKey(example);
    const value = await seal(key, 'backup', emptyFamily());
    const wrong = await deriveVaultKey('wrong-passphrase', value.salt);
    await expect(unseal(wrong, value)).rejects.toThrow('完整性');
    await expect(unseal(key, { ...value, revision: uid() })).rejects.toThrow('完整性');
    await expect(
      unseal(key, {
        ...value,
        encrypted: (value.encrypted.startsWith('A') ? 'B' : 'A') + value.encrypted.slice(1),
      }),
    ).rejects.toThrow('完整性');
    expect(() => readEnvelope({ ...value, version: 99 }, 'backup')).toThrow('版本');
    expect(() => readEnvelope({ ...value, encrypted: 'xx' }, 'backup')).toThrow('不完整');
  });

  it.each(['QuotaExceededError', 'SecurityError', 'AbortError'])(
    'T40 注入 %s 后旧库不动，重试才落盘',
    async (name) => {
      const repository = createRepository('tongyu-unit-' + uid());
      const key = await deriveVaultKey(example);
      const initial = emptyFamily();
      const first = await seal(key, 'vault', initial);
      const modified = await seal(key, 'vault', {
        ...initial,
        profile: { ...initial.profile, alias: 'toy' },
      });
      await repository.replace(null, first);
      const staged = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => {
        throw new DOMException('simulated', name);
      });
      try {
        await expect(repository.replace(first.revision, modified)).rejects.toThrow('simulated');
      } finally {
        staged.mockRestore();
      }
      expect(persistenceMessage(new DOMException('simulated', name))).toContain('未保存');
      expect(await repository.read()).toEqual(first);
      await repository.replace(first.revision, modified);
      expect(await repository.read()).toEqual(modified);
      await expect(repository.replace(first.revision, modified)).rejects.toThrow('另一页');
      expect(await repository.read()).toEqual(modified);
    },
  );

  it('T40 请求已加到事务队列后中断，旧库仍完整且未报告成功', async () => {
    const repository = createRepository('tongyu-unit-' + uid());
    const key = await deriveVaultKey(example);
    const initial = await seal(key, 'vault', emptyFamily());
    const next = await seal(key, 'vault', emptyFamily());
    await repository.replace(null, initial);
    const put = IDBObjectStore.prototype.put;
    const hook = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (
      this: IDBObjectStore,
      ...args
    ) {
      const request = put.apply(this, args);
      this.transaction.abort();
      return request;
    });
    try {
      await expect(repository.replace(initial.revision, next)).rejects.toThrow();
    } finally {
      hook.mockRestore();
    }
    expect(await repository.read()).toEqual(initial);
    await repository.replace(initial.revision, next);
    expect(await repository.read()).toEqual(next);
  });
});
