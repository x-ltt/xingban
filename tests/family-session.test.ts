import { it, expect } from 'vitest';
import { idleLimit, nextCheck } from '../src/family/useFamilySession';

it('跨日和到期检查取最先发生的时间，不因继续操作延长草稿期限', () => {
  const now = new Date(2026, 11, 17, 23, 59, 58).getTime();
  expect(nextCheck(now, now + idleLimit)).toBe(2000);
  expect(nextCheck(now, now + idleLimit, now + 500)).toBe(500);
  expect(nextCheck(now, now + 300, now + 500)).toBe(300);
});

it('过期的时间点不会触发零延迟循环', () => {
  const now = new Date(2026, 11, 17, 12).getTime();
  expect(nextCheck(now, now - 1, now - 2)).toBe(60_000);
});
