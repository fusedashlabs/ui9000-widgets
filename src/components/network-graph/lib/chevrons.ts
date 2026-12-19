import { ACTIVE_LINK_CHEVRON } from './graph-constants.js';

type Point = [along: number, across: number];

/** The part of a polygon on the side of `along = edge` that `keep` accepts (Sutherland–Hodgman). */
function clipAlong(points: Point[], edge: number, keep: (along: number) => boolean): Point[] {
  const out: Point[] = [];
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const previous = points[(index + points.length - 1) % points.length];
    const inside = keep(current[0]);
    if (inside !== keep(previous[0])) {
      const share = (edge - previous[0]) / (current[0] - previous[0]);
      out.push([edge, previous[1] + (current[1] - previous[1]) * share]);
    }
    if (inside) out.push(current);
  }
  return out;
}

/**
 * Chevrons from (x1, y1) toward (x2, y2), for a link `width` wide: a close pattern of bands,
 * each bent in the middle of the line so it points the way the link runs, from its source
 * to its target. Each band is filled from one edge of the line to the other and no further.
 *
 * The pattern is pinned to the `anchor` end (the selected node's) and cut off at both ends of
 * the line, so it holds still while the other end moves: bands slide in and out at the far end
 * instead of the whole pattern jumping. An empty path when the link is too short for one.
 */
export function linkChevrons(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  anchor: 'start' | 'end' = 'start',
): string {
  const { band, gap, slope } = ACTIVE_LINK_CHEVRON;
  const half = width / 2;
  const depth = half * slope;
  const pitch = band + gap;
  const length = Math.hypot(x2 - x1, y2 - y1);
  const span = depth + band;
  if (!(half > 0) || length < span) return '';

  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  const nx = -uy;
  const ny = ux;
  const round = (value: number): number => Math.round(value * 100) / 100;
  /** The point `along` the link and `across` it from its centre line. */
  const at = ([along, across]: Point): string =>
    `${round(x1 + ux * along + nx * across)} ${round(y1 + uy * along + ny * across)}`;

  // Half a gap from the anchored end to the nearest whole band.
  const origin = anchor === 'start' ? gap / 2 : length - gap / 2 - span;
  const firstIndex = Math.ceil((-span - origin) / pitch);
  const lastIndex = Math.floor((length - origin) / pitch);
  let d = '';
  for (let index = firstIndex; index <= lastIndex; index += 1) {
    const back = origin + index * pitch;
    if (back + span <= 0 || back >= length) continue;
    let shape: Point[] = [
      [back, half],
      [back + depth, 0],
      [back, -half],
      [back + band, -half],
      [back + band + depth, 0],
      [back + band, half],
    ];
    if (back < 0) shape = clipAlong(shape, 0, (along) => along >= 0);
    if (back + span > length) shape = clipAlong(shape, length, (along) => along <= length);
    if (shape.length < 3) continue;
    d += `M${shape.map(at).join('L')}Z`;
  }
  return d;
}
