type Point = { x: number; y: number };
type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

// 先减少遮挡面积，面积相同时就近移动。只在单轴无法避开时考虑斜向。
export function placePet(origin: Point, size: number, boxes: Box[], clamp: (x: number, y: number) => Point) {
  const gap = 8;
  function overlap({ x, y }: Point) {
    let total = 0;
    for (const box of boxes) {
      const width = Math.min(x + size + gap, box.right) - Math.max(x - gap, box.left);
      const height = Math.min(y + size + gap, box.bottom) - Math.max(y - gap, box.top);
      if (width > 0 && height > 0) total += width * height;
    }
    return total;
  }
  let best = origin,
    area = overlap(origin),
    distance = 0;
  if (!area) return best;
  function consider(x: number, y: number) {
    const point = clamp(x, y);
    const move = (point.x - origin.x) ** 2 + (point.y - origin.y) ** 2;
    if (!area && move >= distance) return;
    const covered = overlap(point);
    if (covered < area || (covered === area && move < distance)) {
      best = point;
      area = covered;
      distance = move;
    }
  }
  const xs = new Set<number>(),
    ys = new Set<number>();
  for (const box of boxes) {
    xs.add(box.left - size - gap);
    xs.add(box.right + gap);
    ys.add(box.top - size - gap);
    ys.add(box.bottom + gap);
  }
  for (const x of xs) consider(x, origin.y);
  for (const y of ys) consider(origin.x, y);
  if (area) for (const x of xs) for (const y of ys) consider(x, y);
  return best;
}
