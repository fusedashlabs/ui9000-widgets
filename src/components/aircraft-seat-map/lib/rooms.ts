import type { SeatMapRoom, SeatMapRoomSlot } from './types.js';

type Point = [number, number];

/** A galley takes more of the space it shares with lavatories, as in the design. */
const SHARE: Record<SeatMapRoom, number> = { galley: 4, lavatory: 3 };
const GAP = 1.26;
const CORNER = 2;

/** A room with rounded corners and straight sides, which can lean as the cabin narrows. Each side: x at the top and at the bottom. */
export function roomSlot(left: Point, right: Point, top: number, bottom: number): SeatMapRoomSlot {
  const corners: Point[] = [[left[0], top], [right[0], top], [right[1], bottom], [left[1], bottom]];
  const towards = ([x, y]: Point, [toX, toY]: Point) => {
    const share = CORNER / Math.hypot(toX - x, toY - y);
    return `${(x + (toX - x) * share).toFixed(2)} ${(y + (toY - y) * share).toFixed(2)}`;
  };
  const d = corners.map((corner, i) => {
    const before = corners[(i + 3) % 4];
    const after = corners[(i + 1) % 4];
    return `${i ? 'L' : 'M'}${towards(corner, before)}Q${corner.join(' ')} ${towards(corner, after)}`;
  });
  return {
    d: `${d.join('')}Z`,
    x: (left[0] + left[1] + right[0] + right[1]) / 4,
    y: (top + bottom) / 2,
    width: (right[0] + right[1] - left[0] - left[1]) / 2,
    height: bottom - top,
  };
}

/** Rooms side by side across the cabin, in one row. */
export function roomsAcross(rooms: Array<SeatMapRoom | null>, left: Point, right: Point, top: number, bottom: number): SeatMapRoomSlot[] {
  const shares = rooms.map((room) => SHARE[room ?? 'lavatory']);
  const all = shares.reduce((sum, share) => sum + share, 0);
  let done = 0;
  return shares.map((share, i) => {
    const at = (part: number, edge: 0 | 1) => left[edge] + (right[edge] - left[edge]) * (part / all);
    const from = done;
    done += share;
    const inset = (part: number, by: number): Point => [at(part, 0) + by, at(part, 1) + by];
    return roomSlot(inset(from, i ? GAP / 2 : 0), inset(done, i < rooms.length - 1 ? -GAP / 2 : 0), top, bottom);
  });
}
