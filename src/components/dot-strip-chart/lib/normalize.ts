import type {
  DotStripCell,
  DotStripDatum,
  DotStripFusePayload,
  DotStripGraphPayload,
  DotStripInput,
  DotStripLabels,
  DotStripModel,
  DotStripPeriod,
} from './types.js';

export const DEFAULT_LABELS: DotStripLabels = {
  period: 'Period',
  category: 'Category',
  change: 'Change',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Round values the shade can saturate at. */
const NICE = [0.05, 0.1, 0.2, 0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 5, 7.5, 10, 15, 20, 25, 50, 75, 100];

/** Below this a timestamp is in seconds: 1e11 ms is early 1973, 1e11 s the year 5138. */
const SECONDS_BELOW = 1e11;

/**
 * Epoch ms for a period that is a date: a timestamp (milliseconds, or seconds from 3e8 s, 1979, up), or text with a
 * four-digit year that `Date` reads. A smaller number is a label, such as a year or a week.
 */
export function periodDate(raw: unknown): number | null {
  if (typeof raw === 'number') {
    if (raw >= SECONDS_BELOW) return raw;
    return raw >= 3e8 ? raw * 1000 : null;
  }
  const text = String(raw ?? '');
  if (!/\d{4}/.test(text)) return null;
  const t = new Date(text).getTime();
  return Number.isFinite(t) ? t : null;
}

/** `Mar 2013`. */
export function periodLabel(date: number): string {
  const d = new Date(date);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

interface RawChange {
  period: unknown;
  category: unknown;
  change: unknown;
}

function emptyModel(labels: DotStripLabels = DEFAULT_LABELS): DotStripModel {
  return { periods: [], categories: [], scale: 1, labels };
}

function buildModel(raws: RawChange[], labels: DotStripLabels): DotStripModel {
  const byKey = new Map<string, DotStripPeriod>();
  const order: string[] = [];
  const categories = new Set<string>();
  raws.forEach((raw, i) => {
    if (raw.period === null || raw.period === undefined || raw.period === '') return;
    const category = String(raw.category ?? '').trim();
    if (!category || raw.change === null || raw.change === undefined || raw.change === '') return;
    const value = Number(raw.change);
    if (!Number.isFinite(value)) return;
    const key = String(raw.period);
    let period = byKey.get(key);
    if (!period) {
      const date = periodDate(raw.period);
      period = { key, label: date === null ? key : periodLabel(date), date, up: [], down: [], flat: [] };
      byKey.set(key, period);
      order.push(key);
    }
    categories.add(category);
    const cell: DotStripCell = { id: `${key}\0${category}\0${i}`, category, value };
    if (value > 0) period.up.push(cell);
    else if (value < 0) period.down.push(cell);
    else period.flat.push(cell);
  });
  if (!order.length) return emptyModel(labels);

  const periods = order.map((key) => byKey.get(key)!);
  // Dates run in time order; labels keep the order the data gives them.
  if (periods.every((p) => p.date !== null)) periods.sort((a, b) => a.date! - b.date!);
  for (const p of periods) {
    p.up.sort((a, b) => a.value - b.value);
    p.down.sort((a, b) => b.value - a.value);
    p.flat.sort((a, b) => a.category.localeCompare(b.category));
  }

  const abs = periods.flatMap((p) => [...p.up, ...p.down].map((c) => Math.abs(c.value))).sort((a, b) => a - b);
  const p95 = abs.length ? abs[Math.floor((abs.length - 1) * 0.95)]! : 1;
  const scale = NICE.find((n) => n >= p95 * 0.8) ?? NICE[NICE.length - 1]!;
  return { periods, categories: [...categories], scale, labels };
}

function normalizeFuse(payload: DotStripFusePayload): DotStripModel {
  const rows = payload.data ?? [];
  const groupBy = Array.isArray(payload.groupBy) ? payload.groupBy[0] : payload.groupBy;
  const [periodKey = '', categoryKey = groupBy ?? ''] = payload.xAxe ?? [];
  const [changeKey = ''] = payload.yAxe ?? [];
  const details = payload.axisDetails ?? undefined;
  const label = (key: string, fallback: string) => (key && details?.[key]?.label) || key || fallback;
  const labels: DotStripLabels = {
    period: label(periodKey, DEFAULT_LABELS.period),
    category: label(categoryKey, DEFAULT_LABELS.category),
    change: label(changeKey, DEFAULT_LABELS.change),
  };
  if (!rows.length || !periodKey || !categoryKey || !changeKey) return emptyModel(labels);
  return buildModel(
    rows.map((row) => ({ period: row?.[periodKey], category: row?.[categoryKey], change: row?.[changeKey] })),
    labels,
  );
}

function normalizeChanges(changes: DotStripDatum[], overrides: Partial<DotStripLabels> = {}): DotStripModel {
  return buildModel(
    changes.map((c) => ({ period: c?.period, category: c?.category, change: c?.change })),
    { ...DEFAULT_LABELS, ...overrides },
  );
}

/** Normalize FuseDash widget or chat payloads into a dot strip model. */
export function normalizeDotStripData(input: DotStripInput | null | undefined): DotStripModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeChanges(input);
  if ('changes' in input && Array.isArray(input.changes)) {
    return normalizeChanges((input as DotStripGraphPayload).changes, (input as DotStripGraphPayload).labels);
  }
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input as DotStripFusePayload);
  return emptyModel();
}
