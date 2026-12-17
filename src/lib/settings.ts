/**
 * 设置的单一来源：类型、默认值、归一化、分组、搜索条目、本机占用与诊断文本。
 *
 * 约定：
 * 1. 这里只放「这台设备怎么看、怎么听、怎么提醒」的本机偏好，
 *    不写业务数据，也不改服务端权限、同意记录和演示标识。
 * 2. 归一化必须容错：旧版本没有的字段补默认值，越界或非法值回落，
 *    不能因为 localStorage 里一条脏数据让整页报错。
 * 3. 任何一项设置都能随时恢复默认，且恢复默认不动观察、报告、计划这些记录。
 */

export type Palette = 'cream' | 'paper';
export type Contrast = 'normal' | 'high';
export type Density = 'comfortable' | 'standard' | 'compact';
export type FocusRing = 'auto' | 'always';
export type TouchTarget = 'standard' | 'large';
export type StartupPage = 'home' | 'last';
export type PetDock = 'left' | 'right' | 'bottom-right';
export type PetSize = 'small' | 'medium' | 'large';

export const APP_VERSION = '0.1.0 · 候选体验版';

/** 统一的偏好结构。petPos 是点点的实际坐标，和其余「选项型」设置分开看。 */
export interface SettingsPrefs {
  sound: boolean;
  volume: number;
  reduceMotion: boolean;
  readingScale: number;
  petVisible: boolean;
  petDock: PetDock;
  petSize: PetSize;
  petPos: { x: number; y: number } | null;
  palette: Palette;
  contrast: Contrast;
  density: Density;
  focusRing: FocusRing;
  touchTarget: TouchTarget;
  startupPage: StartupPage;
  reminderMinutes: number;
}

/** 会被「恢复默认 / 已改几项」统计的键；petPos 不算，它是位置不是偏好。 */
export const PREFERENCE_KEYS = [
  'sound',
  'volume',
  'reduceMotion',
  'readingScale',
  'petVisible',
  'petDock',
  'petSize',
  'palette',
  'contrast',
  'density',
  'focusRing',
  'touchTarget',
  'startupPage',
  'reminderMinutes',
] as const;

export type PrefKey = (typeof PREFERENCE_KEYS)[number];

export const DEFAULT_SETTINGS: SettingsPrefs = {
  // 原有设置：默认静音、默认有过渡、正文 100%。
  sound: false,
  volume: 0.6,
  reduceMotion: false,
  readingScale: 1,
  petVisible: true,
  petDock: 'bottom-right',
  petSize: 'medium',
  petPos: null,
  // 2026-11-21 补全：外观、无障碍、进入方式与用时提醒。
  palette: 'cream',
  contrast: 'normal',
  density: 'standard',
  focusRing: 'auto',
  touchTarget: 'standard',
  startupPage: 'home',
  reminderMinutes: 0,
};

export const PALETTES: { value: Palette; label: string; hint: string; swatches: string[] }[] = [
  {
    value: 'cream',
    label: '柔光奶油（默认）',
    hint: '米白纸面与暖棕主色，界面最柔和。',
    swatches: ['#fff9ef', '#785c3e', '#f7e8cb'],
  },
  {
    value: 'paper',
    label: '清透白',
    hint: '更接近白纸，文字与边框对比稍强。',
    swatches: ['#fbfbf8', '#6f5a3e', '#f5ead7'],
  },
];

export const CONTRASTS: { value: Contrast; label: string }[] = [
  { value: 'normal', label: '标准对比' },
  { value: 'high', label: '高对比' },
];

export const DENSITIES: { value: Density; label: string }[] = [
  { value: 'comfortable', label: '宽松' },
  { value: 'standard', label: '标准（默认）' },
  { value: 'compact', label: '紧凑' },
];

export const FOCUS_RINGS: { value: FocusRing; label: string }[] = [
  { value: 'auto', label: '跟随默认' },
  { value: 'always', label: '始终显示' },
];

export const TOUCH_TARGETS: { value: TouchTarget; label: string }[] = [
  { value: 'standard', label: '标准（44px）' },
  { value: 'large', label: '放大（48px）' },
];

export const STARTUP_PAGES: { value: StartupPage; label: string; hint: string }[] = [
  { value: 'home', label: '首页', hint: '每次打开都从「首页」开始，位置固定。' },
  { value: 'last', label: '上次停留的页面', hint: '回到上次看的地方；那页已不存在时仍回首页。' },
];

export const PET_SIZES: { value: PetSize; label: string }[] = [
  { value: 'small', label: '小' },
  { value: 'medium', label: '适中' },
  { value: 'large', label: '大' },
];

export const PET_DOCKS: { value: PetDock; label: string }[] = [
  { value: 'left', label: '左侧' },
  { value: 'right', label: '右侧' },
  { value: 'bottom-right', label: '右下' },
];

export const REMINDER_MINUTES = [0, 10, 20, 30, 45, 60] as const;

export const REMINDER_OPTIONS = REMINDER_MINUTES.map((value) => ({
  value: String(value),
  label: value === 0 ? '关闭' : `${value} 分钟`,
}));

/** 「再过一会儿」把它延期多久。 */
export const REMINDER_SNOOZE_MINUTES = 10;

function pickEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function pickNumber(value: unknown, min: number, max: number, fallback: number, step = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const clamped = Math.min(max, Math.max(min, value));
  if (step <= 0) return clamped;
  return Number((Math.round(clamped / step) * step).toFixed(3));
}

function pickPosition(value: unknown): { x: number; y: number } | null {
  if (!value || typeof value !== 'object') return null;
  const point = value as { x?: unknown; y?: unknown };
  if (typeof point.x !== 'number' || typeof point.y !== 'number') return null;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return { x: point.x, y: point.y };
}

/**
 * 把任意来源（旧版本数据、手改过的 localStorage、缺字段的对象）整理成完整偏好。
 * 任何非法值都回落默认，不会抛异常。
 */
export function normalizeSettings(
  raw: Partial<Record<keyof SettingsPrefs, unknown>> | null | undefined,
): SettingsPrefs {
  const value = raw ?? {};
  return {
    sound: pickBool(value.sound, DEFAULT_SETTINGS.sound),
    volume: pickNumber(value.volume, 0, 1, DEFAULT_SETTINGS.volume, 0.05),
    reduceMotion: pickBool(value.reduceMotion, DEFAULT_SETTINGS.reduceMotion),
    readingScale: pickNumber(value.readingScale, 0.9, 1.4, DEFAULT_SETTINGS.readingScale, 0.05),
    petVisible: pickBool(value.petVisible, DEFAULT_SETTINGS.petVisible),
    petDock: pickEnum(value.petDock, ['left', 'right', 'bottom-right'], DEFAULT_SETTINGS.petDock),
    petSize: pickEnum(value.petSize, ['small', 'medium', 'large'], DEFAULT_SETTINGS.petSize),
    petPos: pickPosition(value.petPos),
    palette: pickEnum(value.palette, ['cream', 'paper'], DEFAULT_SETTINGS.palette),
    contrast: pickEnum(value.contrast, ['normal', 'high'], DEFAULT_SETTINGS.contrast),
    density: pickEnum(value.density, ['comfortable', 'standard', 'compact'], DEFAULT_SETTINGS.density),
    focusRing: pickEnum(value.focusRing, ['auto', 'always'], DEFAULT_SETTINGS.focusRing),
    touchTarget: pickEnum(value.touchTarget, ['standard', 'large'], DEFAULT_SETTINGS.touchTarget),
    startupPage: pickEnum(value.startupPage, ['home', 'last'], DEFAULT_SETTINGS.startupPage),
    reminderMinutes: REMINDER_MINUTES.includes(value.reminderMinutes as never)
      ? (value.reminderMinutes as number)
      : DEFAULT_SETTINGS.reminderMinutes,
  };
}

/** 每项设置给用户看的名字；也用于「已改 N 项」的清单。 */
export const SETTING_LABELS: Record<PrefKey, string> = {
  sound: '默认声音',
  volume: '音量',
  reduceMotion: '减少动效',
  readingScale: '正文字号',
  petVisible: '显示点点',
  petDock: '点点停靠位置',
  petSize: '点点大小',
  palette: '界面配色',
  contrast: '对比度',
  density: '布局疏密',
  focusRing: '键盘焦点',
  touchTarget: '点击区域',
  startupPage: '打开后先去',
  reminderMinutes: '屏幕用时提醒',
};

const DOCK_TEXT: Record<PetDock, string> = { left: '左侧', right: '右侧', 'bottom-right': '右下' };
const PET_SIZE_TEXT: Record<PetSize, string> = { small: '小', medium: '适中', large: '大' };

/** 把某项设置的当前值写成一句人话，用于摘要与诊断。 */
export function describeSetting(key: PrefKey, prefs: SettingsPrefs): string {
  switch (key) {
    case 'sound':
      return prefs.sound ? '开启' : '关闭';
    case 'volume':
      return `${Math.round(prefs.volume * 100)}%`;
    case 'reduceMotion':
      return prefs.reduceMotion ? '减少动作' : '保持默认';
    case 'readingScale':
      return `${Math.round(prefs.readingScale * 100)}%`;
    case 'petVisible':
      return prefs.petVisible ? '显示' : '隐藏';
    case 'petDock':
      return DOCK_TEXT[prefs.petDock];
    case 'petSize':
      return PET_SIZE_TEXT[prefs.petSize];
    case 'palette':
      return prefs.palette === 'paper' ? '清透白' : '柔光奶油';
    case 'contrast':
      return prefs.contrast === 'high' ? '高对比' : '标准对比';
    case 'density':
      return prefs.density === 'compact' ? '紧凑' : prefs.density === 'comfortable' ? '宽松' : '标准';
    case 'focusRing':
      return prefs.focusRing === 'always' ? '始终显示' : '跟随默认';
    case 'touchTarget':
      return prefs.touchTarget === 'large' ? '放大' : '标准';
    case 'startupPage':
      return prefs.startupPage === 'last' ? '上次停留的页面' : '首页';
    case 'reminderMinutes':
      return prefs.reminderMinutes > 0 ? `${prefs.reminderMinutes} 分钟` : '关闭';
    default:
      return '';
  }
}

export interface ChangedSetting {
  key: PrefKey;
  label: string;
  value: string;
}

/** 哪些设置已经不是默认值。恢复默认前给用户看清楚会改回什么。 */
export function diffFromDefaults(prefs: SettingsPrefs): ChangedSetting[] {
  const safe = normalizeSettings(prefs);
  return PREFERENCE_KEYS.filter((key) => safe[key] !== DEFAULT_SETTINGS[key]).map((key) => ({
    key,
    label: SETTING_LABELS[key],
    value: describeSetting(key, safe),
  }));
}

/* ------------------------------------------------------------------ *
 * 分组与搜索
 * ------------------------------------------------------------------ */

export interface SettingsSection {
  id: string;
  label: string;
  icon: string;
  summary: string;
}

export const SETTINGS_SECTIONS: SettingsSection[] = [
  { id: 'appearance', label: '外观与阅读', icon: 'chart', summary: '配色、疏密、字号' },
  { id: 'accessibility', label: '无障碍', icon: 'support', summary: '对比度、动效、焦点' },
  { id: 'sound', label: '声音与朗读', icon: 'sound', summary: '静音、音量、试听' },
  { id: 'pet', label: '点点', icon: 'star', summary: '大小、显示、位置' },
  { id: 'rhythm', label: '节奏与进入', icon: 'record', summary: '提醒、打开后去哪' },
  { id: 'data', label: '数据与隐私', icon: 'download', summary: '保存、占用、导出' },
  { id: 'about', label: '关于与版本', icon: 'help', summary: '版本与使用边界' },
];

export interface SettingsEntry {
  id: string;
  section: string;
  label: string;
  keywords: string;
}

/**
 * 搜索用的条目表。id 必须和页面上该控件的 DOM id 一致，
 * 否则「搜索 → 跳转」会跳到一个不存在的位置。
 */
export const SETTINGS_ENTRIES: SettingsEntry[] = [
  {
    id: 'set-palette',
    section: 'appearance',
    label: SETTING_LABELS.palette,
    keywords: 'palette theme color 颜色 配色 主题 背景 奶油 白色 外观 深色',
  },
  {
    id: 'set-density',
    section: 'appearance',
    label: SETTING_LABELS.density,
    keywords: 'density spacing 疏密 间距 紧凑 宽松 排版 布局',
  },
  {
    id: 'set-reading-scale',
    section: 'appearance',
    label: SETTING_LABELS.readingScale,
    keywords: 'font size scale 字号 字体 大一点 小一点 缩放 阅读',
  },
  {
    id: 'set-contrast',
    section: 'accessibility',
    label: SETTING_LABELS.contrast,
    keywords: 'contrast 对比 高对比 看得清 色弱 无障碍',
  },
  {
    id: 'set-reduce-motion',
    section: 'accessibility',
    label: SETTING_LABELS.reduceMotion,
    keywords: 'motion animation 动效 动画 动态 减少 静止 眩晕 感觉',
  },
  {
    id: 'set-focus-ring',
    section: 'accessibility',
    label: SETTING_LABELS.focusRing,
    keywords: 'focus keyboard 键盘 tab 焦点 光标 外框',
  },
  {
    id: 'set-touch-target',
    section: 'accessibility',
    label: SETTING_LABELS.touchTarget,
    keywords: 'touch target 点击 按钮 大小 手指 触摸 够不着',
  },
  {
    id: 'set-sound',
    section: 'sound',
    label: SETTING_LABELS.sound,
    keywords: 'sound audio mute 声音 静音 音效 关掉 开启',
  },
  {
    id: 'set-volume',
    section: 'sound',
    label: SETTING_LABELS.volume,
    keywords: 'volume 音量 大声 小声 试听 朗读',
  },
  {
    id: 'set-pet-size',
    section: 'pet',
    label: SETTING_LABELS.petSize,
    keywords: 'pet 点点 大小 尺寸 助手 浮窗',
  },
  {
    id: 'set-pet-visible',
    section: 'pet',
    label: SETTING_LABELS.petVisible,
    keywords: 'pet hide show 点点 隐藏 显示 关掉 恢复',
  },
  {
    id: 'set-pet-dock',
    section: 'pet',
    label: SETTING_LABELS.petDock,
    keywords: 'pet dock position 点点 位置 停靠 左 右 角',
  },
  {
    id: 'set-reminder',
    section: 'rhythm',
    label: SETTING_LABELS.reminderMinutes,
    keywords: 'reminder break 提醒 用时 休息 久坐 时间 屏幕',
  },
  {
    id: 'set-startup',
    section: 'rhythm',
    label: SETTING_LABELS.startupPage,
    keywords: 'startup entry 打开 启动 首页 上次 进入',
  },
];

/** 按关键词过滤搜索结果；空串返回空数组，交给页面显示「全部」。 */
export function searchSettings(query: string): SettingsEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return SETTINGS_ENTRIES.filter((entry) => {
    const section = SETTINGS_SECTIONS.find((item) => item.id === entry.section);
    const haystack = `${entry.label} ${entry.keywords} ${section?.label ?? ''}`.toLowerCase();
    return haystack.includes(q);
  });
}

/* ------------------------------------------------------------------ *
 * 用时提醒（纯函数，便于单独测试）
 * ------------------------------------------------------------------ */

/**
 * 到点没有？elapsed 是本次打开以来在页面上停留的秒数；
 * snoozedUntil 是「再过一会儿」延到的秒数（null 表示没延过）。
 */
export function reminderDue(elapsedSeconds: number, minutes: number, snoozedUntil: number | null): boolean {
  if (!Number.isFinite(minutes) || minutes <= 0) return false;
  if (!Number.isFinite(elapsedSeconds)) return false;
  const threshold = minutes * 60;
  if (elapsedSeconds < threshold) return false;
  if (snoozedUntil !== null && elapsedSeconds < snoozedUntil) return false;
  return true;
}

/** 把秒数写成「12 分钟」，不足一分钟写「不到 1 分钟」。 */
export function minutesText(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return minutes < 1 ? '不到 1 分钟' : `${minutes} 分钟`;
}

/* ------------------------------------------------------------------ *
 * 把偏好写到 <html>：只改外观属性与字号变量
 * ------------------------------------------------------------------ */

interface RootLike {
  setAttribute(name: string, value: string): void;
  style: { setProperty(name: string, value: string): void };
}

export function applyDocumentSettings(
  prefs: Partial<Record<keyof SettingsPrefs, unknown>> | null | undefined,
  root: RootLike | null | undefined,
): SettingsPrefs {
  const safe = normalizeSettings(prefs);
  if (!root) return safe;
  root.setAttribute('data-palette', safe.palette);
  root.setAttribute('data-contrast', safe.contrast);
  root.setAttribute('data-density', safe.density);
  root.setAttribute('data-focus-ring', safe.focusRing);
  root.setAttribute('data-touch', safe.touchTarget);
  // 字号跟 readingScale 一起缩放：正文与说明同步变大，小字（表头、角标）保持原尺寸，
  // 避免密集页面在 140% 时挤成两行。
  root.style.setProperty('--fs-body', `${(16 * safe.readingScale).toFixed(1)}px`);
  root.style.setProperty('--fs-sm', `${(14 * safe.readingScale).toFixed(1)}px`);
  return safe;
}

/* ------------------------------------------------------------------ *
 * 本机占用
 * ------------------------------------------------------------------ */

interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
}

export interface StorageUsage {
  totalBytes: number;
  namespaceBytes: number;
  otherBytes: number;
  entries: number;
  namespaceEntries: number;
  sorted: { key: string; bytes: number }[];
}

/** 按 UTF-16 估算占用；只读，不写入、不删除任何键。 */
export function measureStorage(storage: StorageLike | null | undefined, namespace: string): StorageUsage {
  if (!storage) {
    return { totalBytes: 0, namespaceBytes: 0, otherBytes: 0, entries: 0, namespaceEntries: 0, sorted: [] };
  }
  const sorted: { key: string; bytes: number }[] = [];
  let totalBytes = 0;
  let namespaceBytes = 0;
  let namespaceEntries = 0;
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key === null) continue;
    const value = storage.getItem(key) ?? '';
    const bytes = (key.length + value.length) * 2;
    totalBytes += bytes;
    if (key.startsWith(namespace)) {
      namespaceBytes += bytes;
      namespaceEntries += 1;
    }
    sorted.push({ key, bytes });
  }
  sorted.sort((a, b) => b.bytes - a.bytes);
  return {
    totalBytes,
    namespaceBytes,
    otherBytes: totalBytes - namespaceBytes,
    entries: sorted.length,
    namespaceEntries,
    sorted: sorted.slice(0, 6),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/* ------------------------------------------------------------------ *
 * 诊断文本：给家长或负责人在反馈时直接复制，不含密码与儿童正文
 * ------------------------------------------------------------------ */

export function buildDiagnostics(input: {
  prefs: SettingsPrefs;
  usage: StorageUsage;
  userAgent?: string;
  href?: string;
  now?: Date;
}): string {
  const safe = normalizeSettings(input.prefs);
  const changed = diffFromDefaults(safe);
  const when = (input.now ?? new Date()).toISOString().slice(0, 19).replace('T', ' ');
  return [
    'SERA·星伴 候选体验版 诊断信息',
    `版本：${APP_VERSION}`,
    `生成时间：${when}`,
    `页面：${input.href || '（未提供）'}`,
    `浏览器：${input.userAgent || '（未提供）'}`,
    `本机占用：${formatBytes(input.usage.totalBytes)}（演示数据 ${formatBytes(input.usage.namespaceBytes)}，其他 ${formatBytes(input.usage.otherBytes)}）`,
    `已改设置：${changed.length ? changed.map((item) => `${item.label}=${item.value}`).join('；') : '无（全部为默认）'}`,
  ].join('\n');
}
