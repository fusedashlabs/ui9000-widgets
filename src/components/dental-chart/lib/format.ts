import type { DentalRestoration, DentalSites } from './types.js';

const RESTORATION_LABELS: Record<DentalRestoration, string> = {
  none: '',
  'ceramic-crown': 'Ceramic crown',
  'metal-crown': 'Metal crown',
  implant: 'Implant',
};

export function formatRestoration(restoration: DentalRestoration): string {
  return RESTORATION_LABELS[restoration];
}

const mm = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** `3 · 2 · 4 mm`, distal to mesial; one figure when the three sites agree. */
export function formatSites(sites: DentalSites | null): string {
  if (!sites) return '';
  const [d, m, s] = sites;
  return d === m && m === s ? `${mm(d)} mm` : `${mm(d)} · ${mm(m)} · ${mm(s)} mm`;
}
