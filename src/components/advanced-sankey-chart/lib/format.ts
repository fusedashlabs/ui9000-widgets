import { formatFuseNumber } from '../../../utils/format-text.js';

export { formatCapitalizedWords } from '../../../utils/format-text.js';

export const NODE_LABEL_MAX = 18;

export function formatAdvancedSankeyValue(value: number): string {
  return formatFuseNumber(value);
}

/** `0.4231` → `42%` (the Figma `XX%` slot). */
export function formatShare(share: number): string {
  return Number.isFinite(share) ? `${Math.round(share * 100)}%` : '';
}

export function truncateLabel(text: string, max = NODE_LABEL_MAX): string {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
