/**
 * 设置：归一化、默认值、差异统计、搜索、占用、诊断与提醒判定。
 *
 * 这些测试针对行为而不是实现细节：
 * - 旧数据缺字段、值越界、类型不对，都不能让页面崩；
 * - 「恢复默认」不能顺手清掉业务记录（这里只验证偏好集合本身是完整的）；
 * - 搜索结果必须能跳到真实存在的控件 id。
 */
import { describe, expect, it } from 'vitest';
import {
  APP_VERSION,
  DEFAULT_SETTINGS,
  PREFERENCE_KEYS,
  REMINDER_MINUTES,
  SETTINGS_ENTRIES,
  SETTINGS_SECTIONS,
  SETTING_LABELS,
  applyDocumentSettings,
  buildDiagnostics,
  describeSetting,
  diffFromDefaults,
  formatBytes,
  measureStorage,
  minutesText,
  normalizeSettings,
  reminderDue,
  searchSettings,
  type SettingsPrefs,
} from '../src/lib/settings';

describe('设置归一化', () => {
  it('空值全部回落到默认', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({})).toEqual(DEFAULT_SETTINGS);
  });

  it('旧版数据只有 8 个字段时，新增字段补默认且原有值保留', () => {
    const legacy = {
      sound: true,
      volume: 0.35,
      reduceMotion: true,
      readingScale: 1.2,
      petVisible: false,
      petDock: 'left',
      petSize: 'large',
      petPos: { x: 40, y: 90 },
    };
    const safe = normalizeSettings(legacy);
    expect(safe.sound).toBe(true);
    expect(safe.volume).toBe(0.35);
    expect(safe.petDock).toBe('left');
    expect(safe.petPos).toEqual({ x: 40, y: 90 });
    // 新字段来自默认值，不因为旧数据缺字段就变成 undefined
    expect(safe.palette).toBe(DEFAULT_SETTINGS.palette);
    expect(safe.contrast).toBe(DEFAULT_SETTINGS.contrast);
    expect(safe.reminderMinutes).toBe(0);
    for (const key of PREFERENCE_KEYS) expect(safe[key]).not.toBeUndefined();
  });

  it('非法值与越界值不会保留，也不会抛异常', () => {
    const dirty = {
      sound: 'yes',
      volume: 9,
      reduceMotion: 1,
      readingScale: 0.1,
      petDock: 'top-left',
      petSize: 'huge',
      petPos: { x: 'a', y: 2 },
      palette: 'dark',
      contrast: 'max',
      density: 'tiny',
      focusRing: 'never',
      touchTarget: 48,
      startupPage: 'settings',
      reminderMinutes: 7,
    };
    const safe = normalizeSettings(dirty as never);
    expect(safe.sound).toBe(false);
    expect(safe.volume).toBe(1);
    expect(safe.reduceMotion).toBe(false);
    expect(safe.readingScale).toBe(0.9);
    expect(safe.petDock).toBe('bottom-right');
    expect(safe.petSize).toBe('medium');
    expect(safe.petPos).toBeNull();
    expect(safe.palette).toBe('cream');
    expect(safe.contrast).toBe('normal');
    expect(safe.density).toBe('standard');
    expect(safe.focusRing).toBe('auto');
    expect(safe.touchTarget).toBe('standard');
    expect(safe.startupPage).toBe('home');
    // 7 分钟不在给定档位内，回落到关闭，不四舍五入成一个「差不多」的值
    expect(safe.reminderMinutes).toBe(0);
  });

  it('音量按 5% 取整，字号按 5% 取整，避免滑杆产生一长串小数', () => {
    expect(normalizeSettings({ volume: 0.333 }).volume).toBe(0.35);
    expect(normalizeSettings({ readingScale: 1.234 }).readingScale).toBe(1.25);
  });

  it('提醒分钟数只接受给定档位', () => {
    for (const minutes of REMINDER_MINUTES) {
      expect(normalizeSettings({ reminderMinutes: minutes }).reminderMinutes).toBe(minutes);
    }
    expect(normalizeSettings({ reminderMinutes: -10 }).reminderMinutes).toBe(0);
    expect(normalizeSettings({ reminderMinutes: 999 }).reminderMinutes).toBe(0);
  });
});

describe('设置差异与描述', () => {
  it('默认状态下没有任何改动', () => {
    expect(diffFromDefaults(DEFAULT_SETTINGS)).toEqual([]);
  });

  it('改动会被逐项列出，且带上人能读懂的值', () => {
    const prefs: SettingsPrefs = {
      ...DEFAULT_SETTINGS,
      readingScale: 1.3,
      palette: 'paper',
      reminderMinutes: 20,
    };
    const changed = diffFromDefaults(prefs);
    expect(changed).toHaveLength(3);
    const labels = changed.map((item) => item.label);
    expect(labels).toContain(SETTING_LABELS.readingScale);
    expect(changed.find((item) => item.key === 'readingScale')?.value).toBe('130%');
    expect(changed.find((item) => item.key === 'reminderMinutes')?.value).toBe('20 分钟');
  });

  it('每一项设置都有名字和描述，不会出现空白条目', () => {
    for (const key of PREFERENCE_KEYS) {
      expect(SETTING_LABELS[key].length).toBeGreaterThan(1);
      expect(describeSetting(key, DEFAULT_SETTINGS).length).toBeGreaterThan(0);
    }
  });

  it('宠物位置变化不算「改了设置」', () => {
    const moved = { ...DEFAULT_SETTINGS, petPos: { x: 12, y: 34 } };
    expect(diffFromDefaults(moved)).toEqual([]);
  });
});

describe('设置分组与搜索', () => {
  it('每个分组都有唯一 id、图标和摘要', () => {
    const ids = SETTINGS_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of SETTINGS_SECTIONS) {
      expect(section.icon.length).toBeGreaterThan(0);
      expect(section.summary.length).toBeGreaterThan(2);
    }
  });

  it('搜索条目都指向存在的分组，且 id 唯一', () => {
    const sections = new Set(SETTINGS_SECTIONS.map((section) => section.id));
    const ids = SETTINGS_ENTRIES.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of SETTINGS_ENTRIES) {
      expect(sections.has(entry.section)).toBe(true);
    }
  });

  it('中文关键词能搜到对应设置', () => {
    expect(searchSettings('字号').map((item) => item.id)).toContain('set-reading-scale');
    expect(searchSettings('点点').map((item) => item.section)).toContain('pet');
    expect(searchSettings('提醒').map((item) => item.id)).toContain('set-reminder');
    expect(searchSettings('导出').length).toBe(0); // 导出不在偏好条目里，属于数据操作
  });

  it('也支持英文与大小写混写', () => {
    expect(searchSettings('PET').length).toBeGreaterThan(0);
    expect(searchSettings('contrast').map((item) => item.id)).toContain('set-contrast');
  });

  it('空搜索返回空数组，交给页面显示全部', () => {
    expect(searchSettings('')).toEqual([]);
    expect(searchSettings('   ')).toEqual([]);
  });

  it('搜不到时返回空数组而不是全部', () => {
    expect(searchSettings('量子力学')).toEqual([]);
  });
});

describe('把设置写到 html 上', () => {
  function fakeRoot() {
    const attributes: Record<string, string> = {};
    const variables: Record<string, string> = {};
    return {
      attributes,
      variables,
      setAttribute(name: string, value: string) {
        attributes[name] = value;
      },
      style: {
        setProperty(name: string, value: string) {
          variables[name] = value;
        },
      },
    };
  }

  it('每个开关都落到一个 data-* 属性上', () => {
    const root = fakeRoot();
    applyDocumentSettings(
      { palette: 'paper', contrast: 'high', density: 'compact', focusRing: 'always', touchTarget: 'large' },
      root,
    );
    expect(root.attributes['data-palette']).toBe('paper');
    expect(root.attributes['data-contrast']).toBe('high');
    expect(root.attributes['data-density']).toBe('compact');
    expect(root.attributes['data-focus-ring']).toBe('always');
    expect(root.attributes['data-touch']).toBe('large');
  });
  it('字号按比例换算成 px，正文与说明同步变化', () => {
    const root = fakeRoot();
    applyDocumentSettings({ readingScale: 1.25 }, root);
    expect(root.variables['--fs-body']).toBe('20.0px');
    expect(root.variables['--fs-sm']).toBe('17.5px');
    // 小字（表头、角标）不跟着放大，避免密集页面换行
    expect(root.variables['--fs-xs']).toBeUndefined();
  });

  it('没有 root 时返回归一化结果而不是抛错', () => {
    const safe = applyDocumentSettings({ palette: 'paper' }, null);
    expect(safe.palette).toBe('paper');
  });
});

describe('本机占用测算', () => {
  function storageWith(values: Record<string, string>) {
    const keys = Object.keys(values);
    return {
      get length() {
        return keys.length;
      },
      key(index: number) {
        return keys[index] ?? null;
      },
      getItem(key: string) {
        return values[key] ?? null;
      },
    };
  }

  it('按命名空间区分自己的数据和别的站点数据', () => {
    const storage = storageWith({
      'xingban.candidate.v1': 'x'.repeat(500),
      'xingban.candidate.v1.lastPath': '/home',
      'other.app': 'y'.repeat(100),
    });
    const usage = measureStorage(storage, 'xingban.candidate.v1');
    expect(usage.namespaceEntries).toBe(2);
    expect(usage.entries).toBe(3);
    expect(usage.namespaceBytes).toBeGreaterThan(1000);
    expect(usage.totalBytes).toBe(usage.namespaceBytes + usage.otherBytes);
  });

  it('没有存储时全部为 0，不抛错', () => {
    const usage = measureStorage(null, 'xingban.candidate.v1');
    expect(usage.totalBytes).toBe(0);
    expect(usage.sorted).toEqual([]);
  });

  it('大小写成可读单位', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.00 MB');
  });
});

describe('用时提醒', () => {
  it('关闭时永不触发', () => {
    expect(reminderDue(99999, 0, null)).toBe(false);
    expect(reminderDue(99999, -5, null)).toBe(false);
  });

  it('没到时间不触发，到时间才触发', () => {
    expect(reminderDue(19 * 60, 20, null)).toBe(false);
    expect(reminderDue(20 * 60, 20, null)).toBe(true);
    expect(reminderDue(21 * 60, 20, null)).toBe(true);
  });

  it('「再过一会儿」在延期结束前不再触发', () => {
    const snoozeUntil = 20 * 60 + 600;
    expect(reminderDue(20 * 60 + 300, 20, snoozeUntil)).toBe(false);
    expect(reminderDue(snoozeUntil, 20, snoozeUntil)).toBe(true);
  });

  it('分钟数写成短句', () => {
    expect(minutesText(30)).toBe('不到 1 分钟');
    expect(minutesText(12 * 60)).toBe('12 分钟');
    expect(minutesText(-100)).toBe('不到 1 分钟');
  });
});

describe('诊断信息', () => {
  it('包含版本、页面和改动摘要，但不含儿童姓名与密码字段', () => {
    const text = buildDiagnostics({
      prefs: { ...DEFAULT_SETTINGS, readingScale: 1.2, reminderMinutes: 30 },
      usage: {
        totalBytes: 4096,
        namespaceBytes: 2048,
        otherBytes: 2048,
        entries: 3,
        namespaceEntries: 1,
        sorted: [],
      },
      userAgent: 'UnitTest/1.0',
      href: 'http://127.0.0.1:5178/#/settings',
      now: new Date('2026-11-21T01:00:00Z'),
    });
    expect(text).toContain(APP_VERSION);
    expect(text).toContain('UnitTest/1.0');
    expect(text).toContain('http://127.0.0.1:5178/#/settings');
    expect(text).toContain('正文字号=120%');
    expect(text).toContain('4.0 KB');
    expect(text).not.toContain('password');
    expect(text).not.toContain('密码');
  });

  it('全部默认时如实写「无」', () => {
    const text = buildDiagnostics({
      prefs: DEFAULT_SETTINGS,
      usage: { totalBytes: 0, namespaceBytes: 0, otherBytes: 0, entries: 0, namespaceEntries: 0, sorted: [] },
    });
    expect(text).toContain('无（全部为默认）');
  });
});
