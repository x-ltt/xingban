/**
 * 读写设置的唯一入口。
 *
 * 为什么不让每个页面直接碰 store.prefs：
 * 1. 读取时统一过 normalizeSettings，旧数据缺字段或值非法也不会把页面弄崩；
 * 2. 写入统一走 setPref，保存失败会进入 store.saveState，页面能提示「没保存上」；
 * 3. 恢复默认只改偏好，不碰观察、报告、计划这些业务记录。
 */
import { computed } from 'vue';
import { useDemo } from '../stores/demo';
import {
  DEFAULT_SETTINGS,
  PREFERENCE_KEYS,
  normalizeSettings,
  type PrefKey,
  type SettingsPrefs,
} from './settings';

/** 写入的键包含 petPos：它不是「偏好项」，但同样走 setPref 才能进入保存流程。 */
export type WritablePrefKey = PrefKey | 'petPos';

export function useSettings() {
  const store = useDemo();
  const settings = computed<SettingsPrefs>(() => normalizeSettings(store.prefs));

  /**
   * pinia 把 setPref 生成成「K extends keyof prefs」的泛型动作，
   * 这里用固定的窄签名包一层，调用处就不用每次写类型断言。
   */
  const setPref = store.setPref as unknown as (key: WritablePrefKey, value: unknown) => void;

  function set(key: WritablePrefKey, value: unknown) {
    setPref(key, value);
  }

  /** 只恢复偏好，不动任何记录。点点位置一并复位。 */
  function resetPreferences() {
    for (const key of PREFERENCE_KEYS) setPref(key, DEFAULT_SETTINGS[key]);
    setPref('petPos', null);
  }

  return { store, settings, set, resetPreferences };
}
