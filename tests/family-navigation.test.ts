import { expect, it } from 'vitest';
import {
  compactMenu,
  currentNav,
  familySection,
  isChildSpace,
  requiresUnlock,
} from '../src/family/navigation';

it('加载、锁定或存储不可用时阻止进入家庭资料页', () => {
  for (const page of ['profile', 'plans', 'records', 'methods', 'handoff', 'quick', 'review', 'studio']) {
    const section = familySection(page);
    for (const state of ['locked', 'loading', 'unavailable'])
      expect(requiresUnlock(section, state), page).toBe(true);
    for (const state of ['empty', 'open']) expect(requiresUnlock(section, state), page).toBe(false);
  }
});

it('锁定状态保留表达和隐私入口，未知路径回到今天', () => {
  for (const page of ['child', 'island']) {
    const section = familySection(page);
    expect(isChildSpace(section)).toBe(true);
    expect(requiresUnlock(section, 'locked')).toBe(false);
  }
  expect(requiresUnlock('privacy', 'locked')).toBe(false);
  for (const input of [undefined, 'toString', '__proto__', 'missing'])
    expect(familySection(input)).toBe('today');
});

it('手机导航保留四个常用入口，快记和回顾归到记录', () => {
  expect(compactMenu.map((item) => item.short)).toEqual(['今天', '办法', '记录', '更多']);
  for (const page of ['quick', 'review']) expect(currentNav(page, true)).toBe('records');
});
