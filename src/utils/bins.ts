/** One histogram bin: values from `x0` up to (not including) `x1`; the last bin includes its end. */
export interface ValueBin {
  x0: number;
  x1: number;
  count: number;
}

/** Bins for `n` values when nothing sets the number: the square root of the count, from 6 to `max`. */
export function defaultBinCount(n: number, max = 40): number {
  return Math.max(6, Math.min(max, Math.ceil(Math.sqrt(Math.max(0, n)))));
}

/** Counts `values` in `count` equal bins over `[min, max]`. Values outside the range are left out. */
export function binValues(values: number[], [min, max]: [number, number], count: number): ValueBin[] {
  const n = Math.max(1, Math.floor(count));
  if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) return [];
  // One distinct value: a bin one unit wide around it.
  const lo = min === max ? min - 0.5 : min;
  const width = (min === max ? 1 : max - min) / n;
  const bins: ValueBin[] = Array.from({ length: n }, (_, i) => ({
    x0: lo + i * width,
    x1: lo + (i + 1) * width,
    count: 0,
  }));
  for (const value of values) {
    if (!Number.isFinite(value) || value < min || value > max) continue;
    bins[Math.min(n - 1, Math.floor((value - lo) / width))].count += 1;
  }
  return bins;
}
