const PANEL_WIDTH = 300;
const PANEL_HEIGHT = 432;
const MARGIN = 8;
const GAP = 12;

interface Launcher {
  x: number;
  y: number;
  size: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

/** 按实际视口放在点点附近。尺寸只在放不下时缩小。 */
export function placePetPanel(
  launcher: Launcher,
  viewportWidth: number,
  viewportHeight: number,
  bottomInset = MARGIN,
) {
  const right = Math.max(MARGIN + 1, viewportWidth - MARGIN);
  const bottom = Math.max(MARGIN + 1, viewportHeight - bottomInset);
  const width = Math.min(PANEL_WIDTH, right - MARGIN);
  const height = Math.min(PANEL_HEIGHT, bottom - MARGIN);

  const { x, y, size } = launcher;
  const centerX = x + size / 2;
  const centerY = y + size / 2;
  const beside = [
    { x: x - GAP - width, y: centerY - height / 2 },
    { x: x + size + GAP, y: centerY - height / 2 },
  ];
  if (centerX <= viewportWidth / 2) beside.reverse();
  const aboveOrBelow = [
    { x: centerX - width / 2, y: y - GAP - height },
    { x: centerX - width / 2, y: y + size + GAP },
  ];
  if (centerY < (MARGIN + bottom) / 2) aboveOrBelow.reverse();

  // 有空间时优先贴着点点的一侧。空间不足时选遮挡最少的位置。
  let best = { x: MARGIN, y: MARGIN, width, height };
  let leastOverlap = Infinity;
  for (const candidate of [...beside, ...aboveOrBelow]) {
    const left = clamp(candidate.x, MARGIN, right - width);
    const top = clamp(candidate.y, MARGIN, bottom - height);
    const overlapX = Math.max(0, Math.min(left + width, x + size) - Math.max(left, x));
    const overlapY = Math.max(0, Math.min(top + height, y + size) - Math.max(top, y));
    const overlap = overlapX * overlapY;
    if (overlap < leastOverlap) {
      best = { x: left, y: top, width, height };
      leastOverlap = overlap;
    }
    if (overlap === 0) break;
  }
  return best;
}
