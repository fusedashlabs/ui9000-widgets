import type { DentalJaw, DentalNumbering, ToothType } from './types.js';

/** FDI quadrant: 1 upper right, 2 upper left, 3 lower left, 4 lower right (the patient's sides). */
type Quadrant = 1 | 2 | 3 | 4;

const POSITION_NAMES = [
  '',
  'central incisor',
  'lateral incisor',
  'canine',
  'first premolar',
  'second premolar',
  'first molar',
  'second molar',
  'third molar',
] as const;

const QUADRANT_PREFIX: Record<Quadrant, string> = { 1: 'UR', 2: 'UL', 3: 'LL', 4: 'LR' };
const QUADRANT_NAME: Record<Quadrant, string> = {
  1: 'Upper right',
  2: 'Upper left',
  3: 'Lower left',
  4: 'Lower right',
};

export function toothType(position: number): ToothType {
  if (position <= 2) return 'incisor';
  if (position === 3) return 'canine';
  if (position <= 5) return 'premolar';
  return 'molar';
}

export function quadrantOf(fdi: number): Quadrant {
  return Math.floor(fdi / 10) as Quadrant;
}

export function positionOf(fdi: number): number {
  return fdi % 10;
}

export function jawOf(fdi: number): DentalJaw {
  return quadrantOf(fdi) <= 2 ? 'upper' : 'lower';
}

/** The patient's side: quadrants 1 and 4 are on the right, drawn on the viewer's left. */
export function sideOf(fdi: number): 'right' | 'left' {
  const q = quadrantOf(fdi);
  return q === 1 || q === 4 ? 'right' : 'left';
}

export function isFdi(n: number): boolean {
  const q = Math.floor(n / 10);
  const p = n % 10;
  return Number.isInteger(n) && q >= 1 && q <= 4 && p >= 1 && p <= 8;
}

export function toothName(fdi: number): string {
  return `${QUADRANT_NAME[quadrantOf(fdi)]} ${POSITION_NAMES[positionOf(fdi)]}`;
}

/** Universal 1 is the upper right third molar, 16 the upper left one, 17 the lower left, 32 the lower right. */
export function fdiToUniversal(fdi: number): number {
  const q = quadrantOf(fdi);
  const p = positionOf(fdi);
  if (q === 1) return 9 - p;
  if (q === 2) return 8 + p;
  if (q === 3) return 25 - p;
  return 24 + p;
}

export function universalToFdi(n: number): number | null {
  if (!Number.isInteger(n) || n < 1 || n > 32) return null;
  if (n <= 8) return 10 + (9 - n);
  if (n <= 16) return 20 + (n - 8);
  if (n <= 24) return 30 + (25 - n);
  return 40 + (n - 24);
}

export function fdiToPalmer(fdi: number): string {
  return `${QUADRANT_PREFIX[quadrantOf(fdi)]}${positionOf(fdi)}`;
}

const QUADRANT_BY_PREFIX: Record<string, Quadrant | undefined> = { UR: 1, UL: 2, LL: 3, LR: 4 };
const PALMER =/^(UR|UL|LL|LR)\s*-?\s*([1-8])$|^([1-8])\s*-?\s*(UR|UL|LL|LR)$/i;

export function palmerToFdi(raw: string): number | null {
  const m = PALMER.exec(raw.trim());
  if (!m) return null;
  const quadrant = QUADRANT_BY_PREFIX[(m[1] ?? m[4] ?? '').toUpperCase()];
  return quadrant ? quadrant * 10 + Number(m[2] ?? m[3]) : null;
}

export function toothLabel(fdi: number, numbering: DentalNumbering): string {
  if (numbering === 'universal') return String(fdiToUniversal(fdi));
  if (numbering === 'palmer') return fdiToPalmer(fdi);
  return String(fdi);
}

/** A tooth number as the data writes it, to FDI; `null` when it names no permanent tooth. */
export function parseTooth(raw: unknown, numbering: DentalNumbering): number | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  if (numbering === 'palmer' || /[a-z]/i.test(text)) return palmerToFdi(text);
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  if (numbering === 'universal') return universalToFdi(n);
  return isFdi(n) ? n : null;
}

/**
 * The numbering the data most likely uses: Palmer when a value has letters, FDI when every
 * number is an FDI tooth, Universal when every one is 1–32 and some is not FDI.
 */
export function detectNumbering(values: unknown[]): DentalNumbering {
  const texts = values.map((v) => String(v ?? '').trim()).filter(Boolean);
  if (!texts.length) return 'fdi';
  if (texts.some((t) => /[a-z]/i.test(t))) return 'palmer';
  const numbers = texts.map(Number);
  if (numbers.every((n) => isFdi(n))) return 'fdi';
  if (numbers.every((n) => Number.isInteger(n) && n >= 1 && n <= 32)) return 'universal';
  return 'fdi';
}

/** The 16 upper teeth then the 16 lower, each row from the viewer's left (patient's right) to right. */
export const DRAW_ORDER: readonly number[] = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];
