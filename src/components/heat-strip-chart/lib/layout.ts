import type { HeatStripModel, HeatStripRow } from './types.js';

/** Height of the value axis, which stays on top while the rows scroll. */
export const AXIS_H = 20;
export const MIN_ROW = 12;
export const MAX_ROW = 22;

export type HeatStripSort = 'data' | 'name' | 'median' | 'range';

export const SORTS: Array<{ key: HeatStripSort; label: string }> = [
  { key: 'data', label: 'Order' },
  { key: 'name', label: 'A–Z' },
  { key: 'median', label: 'Median' },
  { key: 'range', label: 'Range' },
];

/** Data order, A–Z, lowest median first, or widest range first. */
export function sortRows(rows: HeatStripRow[], by: HeatStripSort): HeatStripRow[] {
  const list = rows.slice();
  if (by === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  if (by === 'median') list.sort((a, b) => a.median - b.median);
  if (by === 'range') list.sort((a, b) => b.max - b.min - (a.max - a.min));
  return list;
}

/** A round tick step that leaves about 42px between ticks: 1, 2, 2.5 or 5 times a power of ten. */
export function tickStep(span: number, room: number): number {
  const target = span / Math.max(1, room / 42);
  if (!(target > 0)) return 1;
  const mag = 10 ** Math.floor(Math.log10(target));
  return ([1, 2, 2.5, 5, 10].map((n) => n * mag).find((s) => s >= target * (1 - 1e-9)) ?? 10 * mag);
}

/** The ticks on the value axis: multiples of the step, from the first value to the last. */
export function valueTicks(model: HeatStripModel, step: number): number[] {
  const ticks: number[] = [];
  const end = model.max + model.step / 2;
  // multiply rather than add, so a fractional step does not drift
  for (let k = Math.ceil(model.min / step - 1e-9); k * step <= end; k += 1) ticks.push(+(k * step).toPrecision(12));
  return ticks;
}

export interface HeatStripLayout {
  /** Right edge of the category labels. */
  labelW: number;
  /** Characters a label keeps before it is cut. */
  labelChars: number;
  /** The first cell's left edge and the last cell's right edge. */
  x0: number;
  x1: number;
  cellW: number;
  /** Air between two cells, once they are 5px wide. */
  gap: number;
  rowH: number;
  /** A strip's height within its row. */
  barH: number;
  font: number;
  /** All rows; more than the room when they scroll. */
  rowsH: number;
  xOf: (value: number) => number;
}

/** Geometry for `width` × `height` (the axis included): rows 12–22px tall, scrolling when they don't fit. */
export function layoutHeatStrip(model: HeatStripModel, rows: HeatStripRow[], width: number, height: number): HeatStripLayout {
  const longest = Math.max(0, ...rows.map((r) => r.name.length));
  const labelChars = width < 420 ? 12 : width < 700 ? 16 : 22;
  const labelW = Math.min(width * 0.3, Math.max(56, Math.min(longest, labelChars) * 7 + 14));
  // room for the first and last value at the strip's ends
  const numW = width < 420 ? 18 : 24;
  const x0 = labelW + numW;
  const x1 = Math.max(x0 + 40, width - numW - 4);
  const span = model.max - model.min + model.step;
  const cellW = ((x1 - x0) * model.step) / span;
  const rowH = Math.max(MIN_ROW, Math.min(MAX_ROW, Math.max(0, height - AXIS_H) / Math.max(1, rows.length)));
  return {
    labelW,
    labelChars,
    x0,
    x1,
    cellW,
    gap: cellW >= 5 ? 1 : 0,
    rowH,
    barH: Math.max(8, rowH - (rowH >= 16 ? 5 : 3)),
    font: rowH >= 16 ? 12 : 10,
    rowsH: rows.length * rowH,
    xOf: (v) => x0 + ((v - model.min) / span) * (x1 - x0),
  };
}
