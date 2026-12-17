import { it, expect } from 'vitest';
import { placePet } from '../src/lib/petPlacement';

const clamp = (x: number, y: number) => ({
  x: Math.min(160, Math.max(0, x)),
  y: Math.min(160, Math.max(0, y)),
});

it('点点避让按钮时不会移到旁边的输入框上', () => {
  const button = { left: 120, top: 90, right: 200, bottom: 135 };
  const input = { left: 100, top: 0, right: 200, bottom: 88 };
  const placed = placePet({ x: 140, y: 90 }, 40, [button, input], clamp);
  expect(placed).toEqual({ x: 140, y: 143 });
  expect(placePet(placed, 40, [button, input], clamp)).toBe(placed);
});

it('只有斜向有空位时也能避让', () => {
  const boxes = [
    { left: 0, top: 70, right: 200, bottom: 130 },
    { left: 70, top: 0, right: 130, bottom: 200 },
  ];
  expect(placePet({ x: 80, y: 80 }, 40, boxes, clamp)).toEqual({ x: 22, y: 22 });
});
