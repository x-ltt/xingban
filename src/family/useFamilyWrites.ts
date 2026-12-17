import { computed, ref, shallowRef } from 'vue';
import { cloneData, type ImportPreview } from './data';
import type { FamilyData } from './model';
import { persistenceMessage, type useVault } from './vault';

type WriteVault = Pick<
  ReturnType<typeof useVault>,
  'busy' | 'status' | 'create' | 'unlock' | 'save' | 'damaged' | 'generation'
>;

export function useFamilyWrites(vault: WriteVault, resumeDraft: () => Promise<void>) {
  const message = ref('');
  const error = ref('');
  function silenceNotices() {
    message.value = error.value = '';
  }
  type Pending = { change: (data: FamilyData) => void; done: () => void };
  type Request =
    | { kind: 'unlock'; pending?: Pending; resume?: boolean }
    | { kind: 'create'; pending: Pending }
    | { kind: 'restore'; data: FamilyData };

  const pass = ref('');
  const repeat = ref('');
  const authError = ref('');
  const request = shallowRef<Request>();
  const authorization = computed(() => {
    if (!request.value) return null;
    return request.value.kind === 'unlock' ? 'unlock' : 'create';
  });

  function prompt(next?: Request) {
    pass.value = repeat.value = authError.value = '';
    request.value = next;
  }

  function askAuthorization(resume = false) {
    prompt({ kind: 'unlock', resume });
  }

  function closeAuthorization() {
    prompt();
  }

  async function openAuthorization() {
    const active = request.value;
    if (!active || vault.busy.value) return;
    authError.value = '';
    try {
      if (active.kind === 'unlock') {
        await vault.unlock(pass.value);
        // 口令校验期间可能已切换到儿童端或关闭了弹窗。
        if (request.value !== active) return;
        if (active.pending) await vault.save(active.pending.change);
      } else {
        if (pass.value !== repeat.value) throw new Error('两次成人口令不一致。');
        if (active.kind === 'restore') await vault.create(pass.value, undefined, active.data);
        else await vault.create(pass.value, active.pending.change);
      }
    } catch (failure) {
      if (request.value === active) authError.value = persistenceMessage(failure);
      return;
    }
    if (request.value !== active) return;
    closeAuthorization();
    if (active.kind === 'restore') message.value = '已从加密备份恢复。';
    else active.pending?.done();
    if (active.kind === 'unlock' && active.resume) await resumeDraft();
  }

  async function write(change: (value: FamilyData) => void, done: () => void) {
    silenceNotices();
    if (vault.busy.value) return;
    if (vault.status.value === 'empty' || vault.status.value === 'locked') {
      prompt({ kind: vault.status.value === 'empty' ? 'create' : 'unlock', pending: { change, done } });
      return;
    }
    const epoch = vault.generation.value;
    try {
      await vault.save(change);
      if (epoch === vault.generation.value) done();
    } catch (failure) {
      if (epoch === vault.generation.value) error.value = persistenceMessage(failure);
    }
  }

  function restore(preview: ImportPreview) {
    if (preview.conflicts) return;
    if (vault.status.value === 'empty' || vault.damaged.value) {
      prompt({ kind: 'restore', data: preview.data });
    } else {
      void write(
        (value) => Object.assign(value, cloneData(preview.data)),
        () => {
          message.value = '已核对并恢复备份。';
        },
      );
    }
  }

  return {
    message,
    error,
    silenceNotices,
    authorization,
    pass,
    repeat,
    authError,
    askAuthorization,
    closeAuthorization,
    openAuthorization,
    write,
    restore,
  };
}
