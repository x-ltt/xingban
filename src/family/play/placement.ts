import type { Island } from './works';

// Measure spacing in screen proportions. Leave the path from the pier to
// the house and the bottom corners clear for the guide and controls.
export function freePlace(pieces: Island['pieces'], aspect: number, side?: 'left' | 'right') {
  let best = { x: 50, y: 48 };
  let highest = -Infinity;
  for (let y = 40; y <= 76; y += 6) {
    for (let x = 12; x <= 88; x += 4) {
      if ((side === 'left' && x >= 48) || (side === 'right' && x <= 52)) continue;
      if (y > 64 && (x < 20 || x > 80)) continue;
      if (y < 48 && x < 35) continue;
      const clearance = pieces.reduce(
        (d, p) => Math.min(d, Math.hypot((p.x - x) * aspect, p.y - y) / (p.toy < 2 ? 1.2 : 1)),
        Infinity,
      );
      const pier = Math.hypot((x - 49) * aspect, y - 74);
      const score = Math.min(pier, clearance) - 0.12 * Math.abs(y - 56) - 0.16 * Math.abs(x - 50);
      if (score > highest) {
        highest = score;
        best = { x, y };
      }
    }
  }
  return best;
}
