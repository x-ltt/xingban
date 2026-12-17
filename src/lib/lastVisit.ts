/**
 * 「上次停留的页面」。
 *
 * 只做一件事：记住家长上次看到哪个页面，供设置里「打开后先去」使用。
 * 约束：
 * - 只记路径，不记查询参数里的任何内容，也不记儿童姓名；
 * - 只接受应用内已知的路径形态，异常值一律忽略；
 * - 独立存储键，删掉它不影响演示数据本身。
 */

export const LAST_PATH_KEY = 'xingban.candidate.v1.lastPath';

/** 值得记住的页面：家长工作台与儿童空间，排除纯跳转页与未知路径。 */
const REMEMBERABLE =
  /^\/(home|child-profile|plan|courses|records|family-support|knowledge|collaboration|child-space)(\/[^?#]*)?$/;

export function normalizePath(path: unknown): string | null {
  if (typeof path !== 'string') return null;
  const clean = path.split('?')[0].split('#')[0].trim();
  if (!clean || clean.length > 200) return null;
  if (!REMEMBERABLE.test(clean)) return null;
  return clean;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function readLastPath(storage: StorageLike | null | undefined): string | null {
  try {
    return normalizePath(storage?.getItem(LAST_PATH_KEY));
  } catch {
    return null;
  }
}

export function writeLastPath(storage: StorageLike | null | undefined, path: unknown): void {
  const clean = normalizePath(path);
  if (!clean) return;
  try {
    storage?.setItem(LAST_PATH_KEY, clean);
  } catch {
    /* 存不下只是记不住位置，不影响使用。 */
  }
}

export function clearLastPath(storage: StorageLike | null | undefined): void {
  try {
    storage?.removeItem(LAST_PATH_KEY);
  } catch {
    /* 忽略。 */
  }
}

/**
 * 判断这一次是不是「刚打开」：地址栏里没有具体路径，或正好停在首页。
 * 只有这种情况才按「打开后先去」跳转；页面内点链接跳转不受影响。
 */
export function isEntryLocation(hash: string): boolean {
  const value = (hash || '').trim();
  return value === '' || value === '#/' || value === '#/home' || value === '#/home/';
}
