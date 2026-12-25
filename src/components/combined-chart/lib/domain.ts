import type { CombinedAxis, CombinedLayerType, CombinedSeries } from './types.js';

/** Layers drawn from the zero line, so their axis has to hold it. */
const FROM_ZERO: ReadonlySet<CombinedLayerType> = new Set(['area', 'bar', 'histogram']);

/** How much of the height a histogram takes behind other layers: it is context, not the subject. */
const BACKDROP_SHARE = 0.6;

function valuesOf(series: CombinedSeries): number[] {
  if (series.type === 'box') return series.boxes.flatMap((b) => [b.low, b.high, ...b.outliers]);
  if (series.type === 'histogram') return series.bins.map((b) => b.count);
  return series.points.map((p) => p.y);
}

/**
 * The value axis each shown series is read on. With nothing on the left, the right one moves there, so a chart never
 * has only a right axis.
 */
export function assignAxes(shown: CombinedSeries[]): Map<CombinedAxis, CombinedSeries[]> {
  const left = shown.filter((s) => s.axis === 'left');
  const right = shown.filter((s) => s.axis === 'right');
  if (!left.length) return new Map(right.length ? [['left', right]] : []);
  return new Map<CombinedAxis, CombinedSeries[]>(right.length ? [['left', left], ['right', right]] : [['left', left]]);
}

/** Domain of one value axis. `backdrop`: a histogram behind other layers keeps to the lower part of the plot. */
export function combinedYDomain(series: CombinedSeries[], backdrop = false): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const s of series) {
    for (const v of valuesOf(s)) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (min > max) return [0, 1];
  if (series.some((s) => FROM_ZERO.has(s.type))) {
    const top = Math.max(0, max);
    const bottom = Math.min(0, min);
    if (top === bottom) return [0, 1];
    if (backdrop && series.every((s) => s.type === 'histogram')) return [bottom, top / BACKDROP_SHARE];
    return [bottom, top];
  }
  const pad = (max - min) * 0.05 || Math.abs(max) * 0.1 || 1;
  // Padding alone must not push values that are all positive below zero.
  return [min >= 0 ? Math.max(0, min - pad) : min - pad, max <= 0 ? Math.min(0, max + pad) : max + pad];
}

/** Smallest bubble that can still be seen and pointed at. */
const MIN_BUBBLE_RADIUS = 2;

/**
 * Radius of each size, by size field: the area follows the size, so twice the size covers twice the area. Read over
 * every bubble layer, shown or not, so turning one off never resizes the others.
 */
export function bubbleRadii(series: CombinedSeries[], maxRadius: number): (sizeField: string, size: number) => number {
  const largest = new Map<string, number>();
  for (const s of series) {
    for (const p of s.points) {
      if (p.size !== undefined) largest.set(s.sizeField, Math.max(largest.get(s.sizeField) ?? 0, Math.abs(p.size)));
    }
  }
  return (sizeField, size) => {
    const top = largest.get(sizeField) || 1;
    return Math.max(MIN_BUBBLE_RADIUS, maxRadius * Math.sqrt(Math.abs(size) / top));
  };
}

/** Widens a domain drawn over `length` pixels until every bubble, `r` pixels around its value, is inside it. */
export function fitBubbles(domain: [number, number], bubbles: Array<{ at: number; r: number }>, length: number): [number, number] {
  if (!bubbles.length) return domain;
  const widest = bubbles.reduce((max, b) => Math.max(max, b.r), 0);
  // One value only: any span will do, as long as it is around that value.
  const span = domain[1] - domain[0] || Math.abs(domain[0]) * 0.2 || 1;
  const perPixel = span / Math.max(1, length - 2 * widest);
  let [low, high] = domain;
  for (const { at, r } of bubbles) {
    low = Math.min(low, at - r * perPixel);
    high = Math.max(high, at + r * perPixel);
  }
  // As with the padding: room for a bubble is no reason to show values on the other side of zero.
  return [domain[0] >= 0 ? Math.max(0, low) : low, domain[1] <= 0 ? Math.min(0, high) : high];
}
