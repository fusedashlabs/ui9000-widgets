import type { DotStripModel, DotStripPeriod } from './types.js';

/** Room above the plot for the period labels. */
export const TOP = 22;
/** Narrower columns than this and the oldest periods are dropped. */
export const MIN_CELL = 4;
export const MAX_CELL = 22;

/**
 * Shade step of a change: 0–3 falling (strongest first), 4–7 rising (weakest first). The steps end at ¼, ½ and 1×
 * `scale`, the change at which the shade saturates.
 */
export function binOf(value: number, scale: number): number {
  const r = Math.abs(value) / scale;
  const step = r >= 1 ? 3 : r >= 0.5 ? 2 : r >= 0.25 ? 1 : 0;
  return value < 0 ? 3 - step : 4 + step;
}

/** Stretches of two periods or more where more categories fell than rose. */
export function declineRuns(periods: DotStripPeriod[]): Array<{ from: number; to: number }> {
  const runs: Array<{ from: number; to: number }> = [];
  let start = -1;
  periods.forEach((p, i) => {
    const neg = p.down.length > p.up.length;
    if (neg && start < 0) start = i;
    if (!neg && start >= 0) {
      if (i - start >= 2) runs.push({ from: start, to: i - 1 });
      start = -1;
    }
  });
  if (start >= 0 && periods.length - start >= 2) runs.push({ from: start, to: periods.length - 1 });
  return runs;
}

/** `+0.16%`, `−1.20%`, `0.00%`. */
export function formatChange(value: number): string {
  return `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toFixed(2)}%`;
}

/** `+2`, `−3`, `0`. */
export function formatNet(n: number): string {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

/** Rising minus falling. */
export function netOf(period: DotStripPeriod): number {
  return period.up.length - period.down.length;
}

export interface DotStripLayout {
  /** The periods that fit, the latest ones. */
  periods: DotStripPeriod[];
  /** Older periods left out for want of room. */
  dropped: number;
  left: number;
  plotW: number;
  colW: number;
  /** One category's step up or down; the square is `dot` of it, the rest is the gap. */
  cell: number;
  gap: number;
  dot: number;
  maxUp: number;
  maxDown: number;
  maxFlat: number;
  /** The zero line. */
  y0: number;
  /** Bottom of the unchanged row. */
  flatBase: number;
  /** Bottom of everything drawn. */
  bottom: number;
}

export function layoutDotStrip(model: DotStripModel, width: number, height: number): DotStripLayout {
  const left = width >= 360 ? 44 : 28;
  const plotW = Math.max(0, width - left - 4);
  const all = model.periods;
  const maxCols = Math.max(1, Math.floor(plotW / MIN_CELL));
  const periods = all.length > maxCols ? all.slice(-maxCols) : all;
  const maxUp = Math.max(1, ...periods.map((p) => p.up.length));
  const maxDown = Math.max(0, ...periods.map((p) => p.down.length));
  const maxFlat = Math.max(0, ...periods.map((p) => p.flat.length));
  // the unchanged row stands one row of air below the falling ones
  const flatRows = maxFlat ? maxFlat + 1 : 0;
  const colW = periods.length ? plotW / periods.length : 0;
  const plotH = Math.max(0, height - TOP - 6);
  const cell = Math.max(2, Math.min(MAX_CELL, colW, plotH / (maxUp + maxDown + flatRows + 0.5)));
  const gap = cell >= 6 ? Math.max(1, cell * 0.16) : 0.6;
  const y0 = TOP + 4 + maxUp * cell;
  const flatBase = y0 + (maxDown + flatRows) * cell;
  return {
    periods,
    dropped: all.length - periods.length,
    left,
    plotW,
    colW,
    cell,
    gap,
    dot: cell - gap,
    maxUp,
    maxDown,
    maxFlat,
    y0,
    flatBase,
    bottom: maxFlat ? flatBase : y0 + maxDown * cell,
  };
}

/**
 * Period labels along the top: each year's first period when the periods are dates, else every label that fits.
 * Placed right to left, so a partial first year gives way to the next one; a label that would run past the edge
 * is left out.
 */
export function topAxisMarks(
  periods: DotStripPeriod[],
  colX: (i: number) => number,
  width: number,
): Array<{ i: number; text: string }> {
  const dated = periods.every((p) => p.date !== null);
  const candidates: Array<{ i: number; text: string }> = [];
  periods.forEach((p, i) => {
    if (!dated) {
      candidates.push({ i, text: p.label.length > 10 ? `${p.label.slice(0, 10)}…` : p.label });
      return;
    }
    const year = new Date(p.date!).getUTCFullYear();
    const prev = periods[i - 1];
    if (!prev || new Date(prev.date!).getUTCFullYear() !== year) candidates.push({ i, text: String(year) });
  });
  const marks: Array<{ i: number; text: string }> = [];
  let nextX = Infinity;
  for (let k = candidates.length - 1; k >= 0; k -= 1) {
    const c = candidates[k]!;
    const x = colX(c.i);
    const w = c.text.length * 6.5 + 3;
    if (x + w <= width && nextX - x >= Math.max(44, w + 8)) {
      marks.unshift(c);
      nextX = x;
    }
  }
  return marks;
}

/** Counts on the left: a round step that leaves 18px between ticks, up and down from 0. */
export function countTicks(cell: number, maxUp: number, maxDown: number): number[] {
  const step = [1, 2, 5, 10, 20, 50, 100].find((n) => n * cell >= 18) ?? 100;
  const ticks: number[] = [];
  for (let k = step; k <= maxUp; k += step) ticks.push(k);
  for (let k = step; k <= maxDown; k += step) ticks.push(-k);
  ticks.push(0);
  return ticks;
}

/** The balance line's value per period: a centred 3-period average from 24 periods, so the turn shows through. */
export function balanceTrend(nets: number[]): number[] {
  const win = nets.length >= 24 ? 1 : 0;
  return nets.map((_, i) => {
    const part = nets.slice(Math.max(0, i - win), i + win + 1);
    return part.reduce((a, v) => a + v, 0) / part.length;
  });
}
