import { ACTIVE_LINK_CHEVRON } from './graph-constants.js';

/**
 * Chevrons from (x1, y1) toward (x2, y2), for a link `width` wide: a close pattern of bands,
 * each bent in the middle of the line so it points the way the link runs, from its source
 * to its target. Each band is filled from one edge of the line to the other and no further,
 * so the pattern fills the line exactly. Evenly spaced and centred on the link; an empty
 * path when the link is too short for one.
 */
export function linkChevrons(x1: number, y1: number, x2: number, y2: number, width: number): string {
  const { band, gap, slope } = ACTIVE_LINK_CHEVRON;
  const half = width / 2;
  const depth = half * slope;
  const pitch = band + gap;
  const length = Math.hypot(x2 - x1, y2 - y1);
  const span = depth + band;
  if (!(half > 0) || length < span) return '';
  const count = Math.floor((length - span) / pitch) + 1;

  const ux = (x2 - x1) / length;
  const uy = (y2 - y1) / length;
  const nx = -uy;
  const ny = ux;
  const round = (value: number): number => Math.round(value * 100) / 100;
  /** The point `along` the link and `across` it from its centre line. */
  const at = (along: number, across: number): string =>
    `${round(x1 + ux * along + nx * across)} ${round(y1 + uy * along + ny * across)}`;
  const first = (length - (count - 1) * pitch - span) / 2;
  let d = '';
  for (let index = 0; index < count; index += 1) {
    const back = first + index * pitch;
    d +=
      `M${at(back, half)}L${at(back + depth, 0)}L${at(back, -half)}` +
      `L${at(back + band, -half)}L${at(back + band + depth, 0)}L${at(back + band, half)}Z`;
  }
  return d;
}
