import { effectScope } from 'vue';
import { it, expect, vi, afterEach } from 'vitest';
import { useWaiting } from '../src/family/useWaiting';

afterEach(() => {
  vi.useRealTimers();
});

it('页面挂起后按真实经过时间更新，已到期时停止计时', () => {
  vi.useFakeTimers();
  const scope = effectScope();
  const wait = scope.run(useWaiting)!;
  wait.startKnownWait(3);
  vi.setSystemTime(Date.now() + 119000);
  vi.advanceTimersByTime(1000);
  expect(wait.waitClockText.value).toBe('1 分 00 秒');
  vi.setSystemTime(Date.now() + 71000);
  vi.advanceTimersByTime(1000);
  expect(wait.waitSecondsLeft.value).toBe(0);
  expect(wait.waitProgressPct.value).toBe(100);
  expect(vi.getTimerCount()).toBe(0);
  scope.stop();
});

it('未知等待时长不倒计时，重选和退出不会残留定时器', () => {
  vi.useFakeTimers();
  const scope = effectScope();
  const wait = scope.run(useWaiting)!;
  wait.startKnownWait(1);
  wait.startKnownWait(null);
  expect(wait.waitKnownMinutes.value).toBeNull();
  expect(vi.getTimerCount()).toBe(0);
  wait.startKnownWait(3);
  wait.startKnownWait(5);
  expect(vi.getTimerCount()).toBe(1);
  scope.stop();
  expect(vi.getTimerCount()).toBe(0);
});
