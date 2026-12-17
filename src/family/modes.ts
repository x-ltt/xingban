const key = 'tongyu.demo-session';
let demoMode = false;
let pendingLegacy = '';

export function allowDemo(value: boolean) {
  demoMode = value;
  try {
    if (value) sessionStorage.setItem(key, '1');
    else sessionStorage.removeItem(key);
  } catch {
    /* explicit demo is still usable in the current page */
  }
}

export function isDemoAllowed() {
  try {
    return demoMode || sessionStorage.getItem(key) === '1';
  } catch {
    return demoMode;
  }
}

export function openLegacyInDemo(path: string) {
  pendingLegacy = path;
}

export function takeLegacyPath() {
  const path = pendingLegacy;
  pendingLegacy = '';
  return path || '/home';
}

export function legacyFamilySection(path: string) {
  if (path === '/home') return '';
  if (path === '/records/report-r3') return 'review';
  if (path === '/records/new') return 'quick';
  if (path === '/records') return 'records';
  return 'legacy';
}
