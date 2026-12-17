import { ref } from 'vue';
import { expect, it, vi } from 'vitest';
import { useFamilyWrites } from '../src/family/useFamilyWrites';
import { emptyFamily } from '../src/family/model';
import { mergeFamily } from '../src/family/data';

function setup(status: 'empty' | 'locked' | 'open') {
  const vault = {
    status: ref(status),
    busy: ref(false),
    damaged: ref(false),
    generation: ref(0),
    create: vi.fn(async () => {}),
    unlock: vi.fn(async () => {}),
    save: vi.fn(async () => {}),
  };
  const resume = vi.fn(async () => {});
  return { vault, resume, flow: useFamilyWrites(vault, resume) };
}

it('首次保存先核对两次口令，失败后允许更正', async () => {
  const { flow, vault } = setup('empty');
  const change = vi.fn(),
    done = vi.fn();
  await flow.write(change, done);
  flow.pass.value = 'synthetic';
  await flow.openAuthorization();
  expect(vault.create).not.toHaveBeenCalled();
  expect(flow.authError.value).toContain('不一致');
  flow.repeat.value = flow.pass.value;
  await flow.openAuthorization();
  expect(vault.create).toHaveBeenCalledWith('synthetic', change);
  expect(done).toHaveBeenCalledTimes(1);
  expect(flow.pass.value).toBe('');
  expect(flow.authorization.value).toBeNull();
});

it('解锁尚未返回时取消，旧请求不能写入或关闭新弹窗', async () => {
  const { flow, vault, resume } = setup('locked');
  const done = vi.fn();
  await flow.write(vi.fn(), done);
  const first = flow.openAuthorization();
  flow.closeAuthorization();
  flow.askAuthorization(true);
  await first;
  expect(vault.save).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
  expect(flow.authorization.value).toBe('unlock');
  expect(resume).not.toHaveBeenCalled();
  await flow.openAuthorization();
  expect(resume).toHaveBeenCalledTimes(1);
});

it('备份恢复取消后，新建资料不带入备份', async () => {
  const { flow, vault } = setup('empty');
  flow.restore(mergeFamily(null, emptyFamily()));
  flow.closeAuthorization();
  const change = vi.fn();
  await flow.write(change, vi.fn());
  await flow.openAuthorization();
  expect(vault.create).toHaveBeenCalledWith('', change);
});

it('写入失败或资料库已切换时不能提示成功', async () => {
  const { flow, vault } = setup('open');
  const done = vi.fn();
  vault.save.mockRejectedValueOnce(new Error('保存失败'));
  await flow.write(vi.fn(), done);
  expect(flow.error.value).not.toBe('');
  const pending = flow.write(vi.fn(), done);
  vault.generation.value++;
  await pending;
  expect(done).not.toHaveBeenCalled();
});
