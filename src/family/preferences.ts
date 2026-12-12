import { ref, watch } from 'vue';
import { applyDocumentSettings, normalizeSettings, type SettingsPrefs } from '../lib/settings';

// Only non-identifying presentation choices are device-level.
const key = 'tongyu.display.v1';
export function useFamilySettings() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(key) ?? '{}'); } catch { /* use defaults */ }
  const settings = ref(normalizeSettings(raw));
  watch(settings, value => {
    const safe = applyDocumentSettings(value, document.documentElement);
    document.documentElement.classList.toggle('reduce-motion', safe.reduceMotion);
  }, { immediate: true, deep: true });
  return settings;
}

export function storeSettings(value: SettingsPrefs) {
  const { palette, contrast, readingScale, touchTarget, reduceMotion, petVisible, focusRing, density } = value;
  localStorage.setItem(key, JSON.stringify({ palette, contrast, readingScale, touchTarget, reduceMotion, petVisible, focusRing, density }));
}
