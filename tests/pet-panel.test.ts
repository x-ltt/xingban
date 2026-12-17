import { describe, expect, it } from 'vitest';
import { placePetPanel } from '../src/lib/petPanel';

describe('点点浮窗', () => {
  it('根据点点的位置从相邻一侧打开，外框大小不变', () => {
    const left = placePetPanel({ x: 24, y: 100, size: 116 }, 1440, 800);
    const right = placePetPanel({ x: 1300, y: 660, size: 116 }, 1440, 800);
    expect(left).toEqual({ x: 152, y: 8, width: 300, height: 432 });
    expect(right).toEqual({ x: 988, y: 360, width: 300, height: 432 });
  });

  it('窄屏会在点点上面或下面展开，避开底部导航', () => {
    const above = placePetPanel({ x: 280, y: 668, size: 92 }, 390, 844, 72);
    const below = placePetPanel({ x: 18, y: 50, size: 92 }, 390, 844, 72);
    expect(above).toEqual({ x: 82, y: 224, width: 300, height: 432 });
    expect(below).toEqual({ x: 8, y: 154, width: 300, height: 432 });
  });

  it('空间不够时会缩小到可用范围，尺寸和底部边界对齐', () => {
    const panel = placePetPanel({ x: 120, y: 116, size: 92 }, 320, 375, 72);
    expect(panel).toEqual({ x: 8, y: 8, width: 300, height: 295 });
    expect(placePetPanel({ x: 120, y: 116, size: 92 }, 280, 375, 72)).toEqual({
      x: 8,
      y: 8,
      width: 264,
      height: 295,
    });
  });
});
