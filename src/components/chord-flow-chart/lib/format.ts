import { formatFuseNumber } from '../../../utils/format-text.js';

export { formatCapitalizedWords } from '../../../utils/format-text.js';

/** Mirrors client `formatNumber` (Intl, up to 3 decimals). */
export function formatChordValue(value: number): string {
  return formatFuseNumber(value);
}

/** A node's count on its label: compact past a thousand (`1.2K`). */
export function formatChordCount(value: number): string {
  if (!Number.isFinite(value)) return '';
  if (Math.abs(value) < 1000) return String(Math.round(value * 100) / 100);
  return Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** Share of a whole: `<1%` rather than a rounded-off zero. */
export function formatChordShare(value: number, total: number): string {
  if (!total) return '0%';
  const share = (value / total) * 100;
  return share > 0 && share < 1 ? '<1%' : `${Math.round(share)}%`;
}

export function truncateChordLabel(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(1, max - 3))}...`;
}
