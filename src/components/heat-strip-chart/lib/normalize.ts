import type {
  HeatStripDatum,
  HeatStripFusePayload,
  HeatStripGraphPayload,
  HeatStripInput,
  HeatStripLabels,
  HeatStripModel,
  HeatStripRow,
} from './types.js';

export const DEFAULT_LABELS: HeatStripLabels = {
  category: 'Category',
  value: 'Value',
  count: 'Count',
};

interface RawRecord {
  category: unknown;
  value: unknown;
  /** `undefined` when the payload names no count: the record counts once. */
  count: unknown;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

function emptyModel(labels: HeatStripLabels = DEFAULT_LABELS): HeatStripModel {
  return { rows: [], min: 0, max: 0, step: 1, maxCount: 0, labels };
}

/** More cells than this (range over the smallest gap) would be hairlines: the values go onto equal steps. */
export const MAX_CELLS = 120;
const BIN_STEPS = 40;

/** 1, 2 or 5 times a power of ten, at least the raw step. */
function niceStep(raw: number): number {
  if (!(raw > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  return ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10) * power;
}

/**
 * The step raw values are snapped to when drawing a cell for each distinct one would give hairlines (decimals, or
 * samples that were never binned), else 0. Counted data already on a grid stays as it came.
 */
export function binStep(values: number[]): number {
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  if (sorted.length < 2) return 0;
  let gap = Infinity;
  for (let i = 1; i < sorted.length; i += 1) gap = Math.min(gap, sorted[i]! - sorted[i - 1]!);
  const span = sorted[sorted.length - 1]! - sorted[0]!;
  if (Math.round(span / gap) + 1 <= MAX_CELLS) return 0;
  return niceStep(span / BIN_STEPS);
}

function buildModel(raws: RawRecord[], labels: HeatStripLabels): HeatStripModel {
  const by = new Map<string, Map<number, number>>();
  const order: string[] = [];
  const snap = binStep(raws.map((r) => num(r.value)).filter((n): n is number => n !== null));
  const decimals = snap ? Math.max(0, -Math.floor(Math.log10(snap))) : 0;
  for (const raw of raws) {
    const name = String(raw.category ?? '').trim();
    const read = num(raw.value);
    const value = read !== null && snap ? Number((Math.round(read / snap) * snap).toFixed(decimals)) : read;
    const count = raw.count === undefined ? 1 : num(raw.count);
    if (!name || value === null || count === null || count <= 0) continue;
    let cells = by.get(name);
    if (!cells) {
      cells = new Map();
      by.set(name, cells);
      order.push(name);
    }
    cells.set(value, (cells.get(value) ?? 0) + count);
  }
  if (!order.length) return emptyModel(labels);

  const rows: HeatStripRow[] = order.map((name) => {
    const cells = [...by.get(name)!.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => a.value - b.value);
    const total = cells.reduce((a, c) => a + c.count, 0);
    let acc = 0;
    let median = cells[0]!.value;
    for (const c of cells) {
      acc += c.count;
      if (acc >= total / 2) {
        median = c.value;
        break;
      }
    }
    const peak = cells.reduce((a, c) => (c.count > a.count ? c : a)).value;
    return { key: name, name, cells, min: cells[0]!.value, max: cells[cells.length - 1]!.value, total, median, peak };
  });

  const values = [...new Set(rows.flatMap((r) => r.cells.map((c) => c.value)))].sort((a, b) => a - b);
  // the smallest gap between two values is the cell width
  let step = Infinity;
  for (let i = 1; i < values.length; i += 1) step = Math.min(step, values[i]! - values[i - 1]!);
  if (!Number.isFinite(step) || step <= 0) step = 1;

  return {
    rows,
    min: values[0]!,
    max: values[values.length - 1]!,
    step,
    maxCount: Math.max(...rows.flatMap((r) => r.cells.map((c) => c.count))),
    labels,
  };
}

function normalizeFuse(payload: HeatStripFusePayload): HeatStripModel {
  const rows = payload.data ?? [];
  const [categoryKey = '', valueKey = ''] = payload.xAxe ?? [];
  const [countKey = ''] = payload.yAxe ?? [];
  const details = payload.axisDetails ?? undefined;
  const label = (key: string, fallback: string) => (key && details?.[key]?.label) || key || fallback;
  const labels: HeatStripLabels = {
    category: label(categoryKey, DEFAULT_LABELS.category),
    value: label(valueKey, DEFAULT_LABELS.value),
    count: countKey ? label(countKey, DEFAULT_LABELS.count) : DEFAULT_LABELS.count,
  };
  if (!rows.length || !categoryKey || !valueKey) return emptyModel(labels);
  return buildModel(
    rows.map((row) => ({
      category: row?.[categoryKey],
      value: row?.[valueKey],
      count: countKey ? row?.[countKey] : undefined,
    })),
    labels,
  );
}

function normalizeRecords(records: HeatStripDatum[], overrides: Partial<HeatStripLabels> = {}): HeatStripModel {
  return buildModel(
    // a record without a count counts once; a count of null is skipped, as in a widget's rows
    records.map((r) => ({ category: r?.category, value: r?.value, count: r && 'count' in r ? r.count : undefined })),
    { ...DEFAULT_LABELS, ...overrides },
  );
}

/** Normalize FuseDash widget or chat payloads into a heat strip model. */
export function normalizeHeatStripData(input: HeatStripInput | null | undefined): HeatStripModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeRecords(input);
  if ('records' in input && Array.isArray(input.records)) {
    return normalizeRecords((input as HeatStripGraphPayload).records, (input as HeatStripGraphPayload).labels);
  }
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input as HeatStripFusePayload);
  return emptyModel();
}
