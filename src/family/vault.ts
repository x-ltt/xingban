import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue';
import { cloneData, mergeFamily, parseFamily, type ImportPreview } from './data';
import { deriveVaultKey, readEnvelope, seal, unseal, type Envelope, type VaultKey } from './encryption';
import { emptyFamily, type FamilyData } from './model';
import { createRepository, MalformedVaultError, type Repository } from './repository';

const lockKey = 'tongyu.family.lock-signal';
type Mutation = (next: FamilyData) => void;

export function persistenceMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'QuotaExceededError') return '本机空间不足，未保存。草稿仍在，可以腾出空间后重试。';
    if (error.name === 'SecurityError' || error.name === 'NotAllowedError')
      return '浏览器拒绝访问本机资料，未保存。草稿仍在。';
    return '写入中止，未保存。草稿仍在，可以重试。';
  }
  return error instanceof Error ? error.message : '操作未完成，草稿仍在。';
}

export function useVault(repository: Repository = createRepository()) {
  const data = shallowRef<FamilyData | null>(null);
  const status = ref<'loading' | 'empty' | 'locked' | 'open' | 'unavailable'>('loading');
  const busy = ref(false);
  const problem = ref('');
  const generation = ref(0);
  const damaged = ref(false);
  let key: VaultKey | null = null;
  let current: Envelope | null = null;
  let channel: BroadcastChannel | null = null;
  let alive = true;

  async function refresh() {
    const epoch = generation.value;
    try {
      const read = await repository.read();
      if (epoch !== generation.value || !alive) return;
      current = read;
      damaged.value = false;
      problem.value = '';
      status.value = read ? 'locked' : 'empty';
    } catch (error) {
      if (epoch !== generation.value || !alive) return;
      problem.value = persistenceMessage(error);
      damaged.value = error instanceof MalformedVaultError;
      status.value = 'unavailable';
    }
  }

  function publishLock() {
    channel?.postMessage('lock');
    try {
      localStorage.setItem(lockKey, crypto.randomUUID());
    } catch {
      // BroadcastChannel or the foreground visibility lock covers disabled localStorage.
    }
  }

  function lock(broadcast = false) {
    generation.value++;
    key = null;
    data.value = null;
    if (status.value === 'open') status.value = 'locked';
    if (broadcast) publishLock();
  }

  function handleRemoteLock() {
    if (key || data.value || busy.value) lock();
    if (status.value !== 'unavailable' && !busy.value) void refresh();
  }

  function handleStorage(event: StorageEvent) {
    if (event.key === lockKey) handleRemoteLock();
  }

  function onVisibility() {
    if (document.hidden && status.value === 'open') lock();
  }

  function onPageHide() {
    lock();
  }
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) {
      lock();
      void refresh();
    }
  }

  onMounted(() => {
    if (typeof BroadcastChannel === 'function') {
      channel = new BroadcastChannel(lockKey);
      channel.onmessage = () => handleRemoteLock();
    }
    window.addEventListener('storage', handleStorage);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibility);
    void refresh();
  });

  onUnmounted(() => {
    alive = false;
    lock();
    channel?.close();
    channel = null;
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('pagehide', onPageHide);
    document.removeEventListener('visibilitychange', onVisibility);
  });

  async function run<T>(job: (epoch: number) => Promise<T>) {
    if (busy.value) throw new Error('上一项操作还在处理，请稍等。');
    busy.value = true;
    try {
      return await job(generation.value);
    } finally {
      busy.value = false;
    }
  }

  function assertActive(epoch: number) {
    if (!alive || epoch !== generation.value) throw new Error('资料已锁定。请重新解锁后核对记录。');
  }

  async function unlock(passphrase: string) {
    return run(async (epoch) => {
      const envelope = await repository.read();
      assertActive(epoch);
      if (!envelope) {
        current = null;
        status.value = 'empty';
        throw new Error('这台设备还没有家庭资料。');
      }
      const candidate = await deriveVaultKey(passphrase, envelope.salt);
      const parsed = parseFamily(await unseal(candidate, envelope));
      assertActive(epoch);
      key = candidate;
      current = envelope;
      data.value = parsed;
      status.value = 'open';
      problem.value = '';
    });
  }

  async function commit(
    next: FamilyData,
    activeKey: VaultKey,
    revision: string | null,
    epoch: number,
    repair = false,
  ) {
    const validated = parseFamily(next);
    const envelope = await seal(activeKey, 'vault', validated);
    assertActive(epoch);
    if (repair) await repository.repair(envelope);
    else await repository.replace(revision, envelope);
    if (generation.value === epoch && alive) {
      key = activeKey;
      current = envelope;
      data.value = validated;
      status.value = 'open';
      damaged.value = false;
    }
    publishLock();
  }

  async function create(passphrase: string, change: Mutation = () => {}, restored?: FamilyData) {
    return run(async (epoch) => {
      const repair = status.value === 'unavailable' && damaged.value && Boolean(restored);
      if (status.value !== 'empty' && !repair) throw new Error('这台设备已有资料，请解锁后再操作。');
      const candidate = await deriveVaultKey(passphrase);
      const next = restored ? cloneData(restored) : emptyFamily();
      change(next);
      await commit(next, candidate, null, epoch, repair);
    });
  }

  async function save(change: Mutation) {
    return run(async (epoch) => {
      if (!key || !current || !data.value) throw new Error('请先解锁家庭资料。');
      const next = cloneData(data.value);
      change(next);
      await commit(next, key, current.revision, epoch);
    });
  }

  async function backup(passphrase: string) {
    return run(async (epoch) => {
      if (!data.value) throw new Error('请先解锁家庭资料。');
      const family = data.value;
      const backupKey = await deriveVaultKey(passphrase);
      const encrypted = await seal(backupKey, 'backup', family);
      assertActive(epoch);
      return encrypted;
    });
  }

  async function previewImport(file: File, passphrase: string): Promise<ImportPreview> {
    return run(async (epoch) => {
      if (status.value === 'locked' || status.value === 'loading')
        throw new Error('请先解锁或等待读取本机资料。');
      if (file.size > 24_010_000) throw new Error('备份文件超过本机支持的大小。');
      let raw: unknown;
      try {
        raw = JSON.parse(await file.text());
      } catch {
        throw new Error('备份文件不完整，无法读取。原有资料未改动。');
      }
      const envelope = readEnvelope(raw, 'backup');
      const backupKey = await deriveVaultKey(passphrase, envelope.salt);
      const family = parseFamily(await unseal(backupKey, envelope));
      assertActive(epoch);
      return mergeFamily(data.value, family);
    });
  }

  async function clear(passphrase: string) {
    return run(async (epoch) => {
      if (!data.value || !current) throw new Error('请先解锁家庭资料。');
      const envelope = current;
      await unseal(await deriveVaultKey(passphrase, envelope.salt), envelope);
      assertActive(epoch);
      await repository.replace(envelope.revision, null);
      lock(true);
      current = null;
      status.value = 'empty';
    });
  }

  // Ephemeral only. The caller keeps ciphertext in memory until the adult returns.
  async function wrapDraft(payload: unknown) {
    if (!key || !data.value) throw new Error('家庭资料已锁定。');
    const epoch = generation.value;
    const encrypted = await seal(key, 'vault', { familyId: data.value.familyId, payload });
    assertActive(epoch);
    return encrypted;
  }
  async function unwrapDraft<T>(encrypted: Envelope) {
    if (!key || !data.value) throw new Error('请先解锁家庭资料。');
    const epoch = generation.value;
    const draft = (await unseal(key, encrypted)) as { familyId: string; payload: T };
    assertActive(epoch);
    if (draft.familyId !== data.value.familyId) throw new Error('草稿来自另一个家庭。');
    return draft.payload;
  }
  return {
    wrapDraft,
    unwrapDraft,
    data,
    status,
    busy,
    problem,
    generation,
    damaged,
    isOpen: computed(() => status.value === 'open' && data.value !== null),
    refresh,
    lock,
    unlock,
    create,
    save,
    backup,
    previewImport,
    clear,
  };
}
