import type { CombinedBox } from './types.js';

/** Quantile of an ascending list, interpolated between neighbours. */
export function quantileSorted(sorted: number[], p: number): number {
  const at = (sorted.length - 1) * p;
  const lower = Math.floor(at);
  const upper = Math.ceil(at);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (at - lower);
}

/** Box and whiskers of raw values: the whiskers end at the last value within 1.5 × the box, the rest are outliers. */
export function boxOf(x: string, values: number[]): CombinedBox | null {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const q1 = quantileSorted(sorted, 0.25);
  const q3 = quantileSorted(sorted, 0.75);
  const reach = (q3 - q1) * 1.5;
  const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach);
  return {
    x,
    low: inside[0],
    q1,
    median: quantileSorted(sorted, 0.5),
    q3,
    high: inside[inside.length - 1],
    outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach),
  };
}
