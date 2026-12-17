/**
 * 「打开后先去」的路径记录。
 *
 * 只记路径，不记查询参数；只接受应用内已知页面；异常值一律忽略。
 */
import { describe, expect, it } from 'vitest';
import {
  LAST_PATH_KEY,
  clearLastPath,
  isEntryLocation,
  normalizePath,
  readLastPath,
  writeLastPath,
} from '../src/lib/lastVisit';

function makeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    raw: map,
  };
}

describe('记住上次停留的页面', () => {
  it('接受应用内已知页面', () => {
    expect(normalizePath('/home')).toBe('/home');
    expect(normalizePath('/plan')).toBe('/plan');
    expect(normalizePath('/records/new')).toBe('/records/new');
    expect(normalizePath('/family-support/history')).toBe('/family-support/history');
    expect(normalizePath('/child-space/library')).toBe('/child-space/library');
  });

  it('丢掉查询参数与锚点，只留路径', () => {
    expect(normalizePath('/courses?goalId=g01&planVersion=2')).toBe('/courses');
    expect(normalizePath('/family-support#caregiving-rhythm')).toBe('/family-support');
  });

  it('拒绝未知、无关和超长路径', () => {
    expect(normalizePath('/about-demo')).toBeNull(); // 说明页不必记住
    expect(normalizePath('/settings')).toBeNull(); // 设置页自己不记
    expect(normalizePath('https://evil.example/home')).toBeNull();
    expect(normalizePath('')).toBeNull();
    expect(normalizePath(null)).toBeNull();
    expect(normalizePath(123)).toBeNull();
    expect(normalizePath('/home/' + 'x'.repeat(300))).toBeNull();
  });

  it('能写能读能清', () => {
    const storage = makeStorage();
    writeLastPath(storage, '/records');
    expect(storage.raw.get(LAST_PATH_KEY)).toBe('/records');
    expect(readLastPath(storage)).toBe('/records');
    clearLastPath(storage);
    expect(readLastPath(storage)).toBeNull();
  });

  it('写入非法路径不会覆盖已有记录', () => {
    const storage = makeStorage({ [LAST_PATH_KEY]: '/plan' });
    writeLastPath(storage, '/settings');
    expect(readLastPath(storage)).toBe('/plan');
  });

  it('存储抛异常时不崩，读回 null', () => {
    const broken = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('denied');
      },
      removeItem: () => {
        throw new Error('denied');
      },
    };
    expect(readLastPath(broken)).toBeNull();
    expect(() => writeLastPath(broken, '/home')).not.toThrow();
    expect(() => clearLastPath(broken)).not.toThrow();
  });
});

describe('判断是不是「刚打开」', () => {
  it('空地址、根路径与首页都算刚打开', () => {
    expect(isEntryLocation('')).toBe(true);
    expect(isEntryLocation('#/')).toBe(true);
    expect(isEntryLocation('#/home')).toBe(true);
    expect(isEntryLocation('  #/home/  ')).toBe(true);
  });

  it('已经停在别的页面时不算，避免页面内跳转被拽走', () => {
    expect(isEntryLocation('#/records')).toBe(false);
    expect(isEntryLocation('#/child-space')).toBe(false);
    expect(isEntryLocation('#/settings')).toBe(false);
  });
});
