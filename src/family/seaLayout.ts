// Coordinates in the three painted maps, expressed as percentages of the sea.
export type Point = [number, number];
type Island = 'home' | 'change' | 'rest' | 'play';
type Harbor = { label: Point; pier: Point };
interface Bay {
  islands: Record<Island, Harbor>;
  start: Point;
  animals: Point[];
  channel: number;
}
export const bays: Record<'wide' | 'tall' | 'strip', Bay> = {
  wide: {
    islands: {
      home: { label: [20, 36], pier: [35, 44] },
      change: { label: [81, 39], pier: [63, 46] },
      rest: { label: [21, 88], pier: [41, 82] },
      play: { label: [80, 85], pier: [59, 82] },
    },
    start: [50, 51],
    animals: [
      [47, 23],
      [51, 69],
    ],
    channel: 50,
  },
  tall: {
    islands: {
      home: { label: [23, 31], pier: [37, 44] },
      change: { label: [77, 35], pier: [62, 48] },
      rest: { label: [22, 79], pier: [43, 85] },
      play: { label: [78, 78], pier: [56, 85] },
    },
    start: [51, 47],
    animals: [
      [17, 41],
      [84, 46],
    ],
    channel: 45,
  },
  strip: {
    islands: {
      home: { label: [12.5, 55], pier: [13, 81] },
      change: { label: [37.5, 55], pier: [37, 81] },
      rest: { label: [62.5, 55], pier: [62, 81] },
      play: { label: [87.5, 55], pier: [87, 81] },
    },
    start: [50, 81],
    animals: [
      [24, 81],
      [76, 81],
    ],
    channel: 81,
  },
};
export type Layout = keyof typeof bays;
export function seaLayout(width: number, height: number): Layout {
  if (width / height > 2.5) return 'strip';
  return width / height < 1.16 ? 'tall' : 'wide';
}

export function harbor(layout: Layout, id: string) {
  return bays[layout].islands[id as Island];
}

function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}

// Stay within open water, even when a touch falls on rocks beside the dock.
export function waterPoint(layout: Layout, x: number, y: number): Point {
  if (layout === 'strip') return [clamp(x, 6, 94), clamp(y, 78, 88)];
  const bay = bays[layout];
  if (Math.abs(y - bay.channel) < 8) {
    const width = layout === 'wide' ? 15 : 40;
    return [clamp(x, 50 - width, 50 + width), clamp(y, bay.channel - 3, bay.channel + 3)];
  }
  if (layout === 'tall' && y > 83) return [clamp(x, 19, 81), 88];
  const width = layout === 'wide' ? 6 : 2;
  return [clamp(x, 50 - width, 50 + width), clamp(y, 14, 90)];
}

export function waterRoute(layout: Layout, start: Point, end: Point): Point[] {
  const path: Point[] = [start];
  if (layout !== 'strip' && Math.abs(start[1] - end[1]) > 9) {
    // The islands leave a north-south passage and two east-west passages.
    path.push([50, start[1]], [50, end[1]]);
  }
  path.push(end);
  return path;
}

export function sailPosition(points: Point[], t: number, aspect: number): Point {
  const distances = points
    .slice(1)
    .map(([x, y], i) => Math.hypot((x - points[i][0]) * aspect, y - points[i][1]));
  let remaining = distances.reduce((sum, length) => sum + length, 0) * t;
  for (const [index, distance] of distances.entries()) {
    if (distance > 0 && remaining < distance) {
      const [x, y] = points[index];
      const [tx, ty] = points[index + 1];
      return [x + ((tx - x) * remaining) / distance, y + ((ty - y) * remaining) / distance];
    }
    remaining -= distance;
  }
  return points[points.length - 1];
}
