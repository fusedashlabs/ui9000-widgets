import {
  DRAW_ORDER,
  detectNumbering,
  jawOf,
  parseTooth,
  positionOf,
  sideOf,
  toothLabel,
  toothName,
  toothType,
} from './teeth.js';
import type {
  DentalInput,
  DentalModel,
  DentalNumbering,
  DentalRestoration,
  DentalSites,
  DentalStatus,
  DentalToothDatum,
  DentalToothInput,
} from './types.js';

/** Crown colours for statuses the data does not colour itself, in the order they appear (Figma Section 3). */
export const DENTAL_STATUS_PALETTE = ['#F2557F', '#FF8F3F', '#F5B83D', '#7B61FF', '#2BB673', '#3DA5F4'] as const;

/** Statuses that mean nothing to draw. */
const NO_STATUS = /^(healthy|ok|none|normal|sound|-)?$/i;

/** Column names a FuseDash row may use for each field, after the tooth column `arrangeBy` names. */
const ALIASES = {
  tooth: ['tooth', 'toothNumber', 'tooth_number', 'number', 'id'],
  status: ['status', 'condition', 'diagnosis'],
  restoration: ['restoration', 'treatment'],
  missing: ['missing', 'absent', 'extracted'],
  probingDepth: ['probingDepth', 'probing_depth', 'pd', 'pocketDepth'],
  gingivalMargin: ['gingivalMargin', 'gingival_margin', 'gm', 'recession'],
  note: ['note', 'notes', 'comment'],
} as const;

const NUMBERINGS: readonly DentalNumbering[] = ['fdi', 'universal', 'palmer'];

function readNumbering(raw: unknown): DentalNumbering | null {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'iso' || value === 'fdi-iso') return 'fdi';
  if (value === 'ada' || value === 'american') return 'universal';
  return (NUMBERINGS as readonly string[]).includes(value) ? (value as DentalNumbering) : null;
}

function pick(row: Record<string, unknown>, keys: readonly string[]): unknown {
  for (const key of keys) {
    if (key in row && row[key] !== undefined) return row[key];
  }
  const lower = new Map(Object.keys(row).map((k) => [k.toLowerCase(), k]));
  for (const key of keys) {
    const found = lower.get(key.toLowerCase());
    if (found !== undefined) return row[found];
  }
  return undefined;
}

/** Rows (FuseDash) or tooth records, each as a `DentalToothInput`. */
function readRecords(input: unknown): { records: DentalToothInput[]; numbering: unknown; statuses: unknown } {
  if (Array.isArray(input)) {
    return { records: input.filter(isRecordLike).map((row) => fromRow(row, ALIASES.tooth)), numbering: null, statuses: null };
  }
  if (!input || typeof input !== 'object') return { records: [], numbering: null, statuses: null };
  const payload = input as Record<string, unknown>;
  if (Array.isArray(payload.teeth)) {
    return {
      records: payload.teeth.filter(isRecordLike).map((row) => fromRow(row, ALIASES.tooth)),
      numbering: payload.numbering,
      statuses: payload.statuses,
    };
  }
  if (Array.isArray(payload.data)) {
    const arrangeBy = Array.isArray(payload.arrangeBy) ? payload.arrangeBy.filter((k): k is string => typeof k === 'string') : [];
    const toothKeys = arrangeBy.length ? [arrangeBy[0]!, ...ALIASES.tooth] : ALIASES.tooth;
    return {
      records: payload.data.filter(isRecordLike).map((row) => fromRow(row, toothKeys)),
      numbering: payload.numbering,
      statuses: payload.statuses,
    };
  }
  return { records: [], numbering: null, statuses: null };
}

function isRecordLike(row: unknown): row is Record<string, unknown> {
  return Boolean(row) && typeof row === 'object' && !Array.isArray(row);
}

function fromRow(row: Record<string, unknown>, toothKeys: readonly string[]): DentalToothInput {
  return {
    tooth: pick(row, toothKeys) as DentalToothInput['tooth'],
    status: pick(row, ALIASES.status) as string | null,
    restoration: pick(row, ALIASES.restoration) as string | null,
    missing: readFlag(pick(row, ALIASES.missing)),
    probingDepth: pick(row, ALIASES.probingDepth) as DentalToothInput['probingDepth'],
    gingivalMargin: pick(row, ALIASES.gingivalMargin) as DentalToothInput['gingivalMargin'],
    note: pick(row, ALIASES.note) as string | null,
  };
}

function readFlag(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw !== 0;
  return /^(true|yes|y|1|missing|x)$/i.test(String(raw ?? '').trim());
}

/** One value for all three sites, three values, or text such as `3 2 4` / `3,2,4`. */
export function readSites(raw: unknown): DentalSites | null {
  let values: unknown[];
  if (Array.isArray(raw)) values = raw;
  else if (typeof raw === 'string') values = raw.split(/[\s,;/|]+/).filter(Boolean);
  else values = [raw];
  const numbers = values.map((v) => (v === null || v === '' ? NaN : Number(v)));
  if (numbers.length === 1 && Number.isFinite(numbers[0])) return [numbers[0]!, numbers[0]!, numbers[0]!];
  if (numbers.length < 3 || !numbers.slice(0, 3).every((n) => Number.isFinite(n))) return null;
  return [numbers[0]!, numbers[1]!, numbers[2]!];
}

export function readRestoration(raw: unknown): DentalRestoration {
  const value = String(raw ?? '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (!value) return 'none';
  if (value.includes('implant')) return 'implant';
  if (value.includes('metal') || value.includes('gold') || value === 'pfm') return 'metal-crown';
  if (value.includes('ceramic') || value.includes('porcelain') || value.includes('zirconia') || value === 'crown') {
    return 'ceramic-crown';
  }
  return 'none';
}

const slug = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const capitalize = (text: string): string => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

class StatusBook {
  private readonly declared = new Map<string, DentalStatus>();
  private readonly used = new Map<string, DentalStatus>();
  private nextColor = 0;

  constructor(raw: unknown) {
    if (!Array.isArray(raw)) return;
    for (const item of raw) {
      if (!isRecordLike(item)) continue;
      const id = String(item.id ?? item.label ?? '').trim();
      if (!id) continue;
      const label = String(item.label ?? id).trim() || id;
      const color = typeof item.color === 'string' && item.color.trim() ? item.color.trim() : this.takeColor();
      const status = { id, label, color };
      this.declared.set(slug(id), status);
      this.declared.set(slug(label), status);
    }
  }

  private takeColor(): string {
    const color = DENTAL_STATUS_PALETTE[this.nextColor % DENTAL_STATUS_PALETTE.length]!;
    this.nextColor += 1;
    return color;
  }

  resolve(raw: unknown): DentalStatus | null {
    const text = String(raw ?? '').trim();
    if (NO_STATUS.test(text)) return null;
    const key = slug(text);
    let status = this.declared.get(key);
    if (!status) {
      status = { id: key || text, label: capitalize(text), color: this.takeColor() };
      this.declared.set(key, status);
    }
    if (!this.used.has(status.id)) this.used.set(status.id, status);
    return status;
  }

  inUse(): DentalStatus[] {
    return [...this.used.values()];
  }
}

function blankTooth(id: number, numbering: DentalNumbering): DentalToothDatum {
  const position = positionOf(id);
  return {
    id,
    label: toothLabel(id, numbering),
    name: toothName(id),
    type: toothType(position),
    jaw: jawOf(id),
    side: sideOf(id),
    position,
    missing: false,
    status: null,
    restoration: 'none',
    probingDepth: null,
    gingivalMargin: null,
    note: '',
    recorded: false,
  };
}

/**
 * The 32 permanent teeth, in drawing order, with what the data says about each. A tooth the data
 * names twice keeps the later record. Numbers that name no permanent tooth are dropped.
 */
export function normalizeDentalData(input: DentalInput | unknown, numberingOverride?: string | null): DentalModel {
  const { records, numbering: declared, statuses } = readRecords(input);
  const numbering =
    readNumbering(numberingOverride) ?? readNumbering(declared) ?? detectNumbering(records.map((r) => r.tooth));
  const book = new StatusBook(statuses);
  const byId = new Map<number, DentalToothDatum>(DRAW_ORDER.map((id) => [id, blankTooth(id, numbering)]));

  let recorded = 0;
  for (const record of records) {
    const id = parseTooth(record.tooth, numbering);
    const tooth = id === null ? undefined : byId.get(id);
    if (!tooth) continue;
    recorded += 1;
    const restoration = readRestoration(record.restoration);
    byId.set(tooth.id, {
      ...tooth,
      // an implant stands in for the missing root, so the tooth is drawn
      missing: readFlag(record.missing) && restoration !== 'implant',
      status: book.resolve(record.status),
      restoration,
      probingDepth: readSites(record.probingDepth),
      gingivalMargin: readSites(record.gingivalMargin),
      note: String(record.note ?? '').trim(),
      recorded: true,
    });
  }

  const teeth = DRAW_ORDER.map((id) => byId.get(id)!);
  return {
    numbering,
    teeth,
    statuses: book.inUse(),
    hasPerio: teeth.some((t) => !t.missing && (t.probingDepth || t.gingivalMargin)),
    empty: recorded === 0,
  };
}
