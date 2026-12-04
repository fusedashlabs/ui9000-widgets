import type { ResolvedMode } from '../../../context/resolve-mode.js';
import { sequentialPalette, type ChartStyleId } from '../../../utils/chart-theme.js';

/** Colour classes on the scale. */
export const CLASSES = 7;

const NICE = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 120, 150];

/**
 * Class breaks for the colour scale: 1–5 first (rare values stand out as the palest cell), then roughly geometric
 * steps up to the maximum, rounded to readable numbers. Returns the upper bound of each class but the last.
 */
export function classBreaks(maxCount: number, classes: number = CLASSES): number[] {
  if (maxCount <= classes) return Array.from({ length: Math.max(0, Math.ceil(maxCount) - 1) }, (_, i) => i + 1);
  const first = Math.min(5, Math.max(1, Math.round(maxCount / 40)));
  const out = [first];
  const ratio = (maxCount / first) ** (1 / (classes - 1));
  for (let i = 1; i < classes - 1; i += 1) {
    const raw = first * ratio ** i;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const nice = NICE.map((n) => (n * mag) / (mag >= 10 ? 10 : 1)).find((n) => n >= raw) ?? raw;
    const v = Math.round(nice);
    if (v > out[out.length - 1]!) out.push(v);
  }
  return out;
}

/** The class a count falls in: 0 for the palest, `breaks.length` for the darkest. */
export function classOf(count: number, breaks: number[]): number {
  const i = breaks.findIndex((b) => count <= b);
  return i === -1 ? breaks.length : i;
}

/**
 * The page's first sequential ramp (`SequentialColors`, seven steps), palest first. In dark the ramp turns round,
 * so the biggest counts stay the brightest against the background.
 */
export function heatStripShades(styleId: ChartStyleId, mode: ResolvedMode): string[] {
  const ramp = sequentialPalette(styleId, 1);
  return mode === 'dark' ? [...ramp].reverse() : [...ramp];
}

/** A class's shade: the classes spread over the whole ramp, so few classes still run palest to darkest. */
export function classColor(i: number, breaks: number[], shades: string[]): string {
  const n = breaks.length + 1;
  const last = shades.length - 1;
  const k = n <= 1 ? last : Math.round((i / (n - 1)) * last);
  return shades[Math.max(0, Math.min(last, k))]!;
}

/** Neutral paint that has no `WidgetTheme` field, from the client design-system tokens. */
export interface HeatStripInk {
  /** `neutralBorderWeakest`: gridlines at the ticks. */
  grid: string;
  /** `neutral.background.transparent.weaker`: every other row's lane. */
  stripe: string;
  /** `neutral.background.transparent.default`: the focused row's lane. */
  focus: string;
  /** `neutralBorderWeaker`: the sort control's outline. */
  border: string;
  /** `neutralBackgroundActive`: the chosen sort. */
  active: string;
}

export function heatStripInk(mode: ResolvedMode): HeatStripInk {
  return mode === 'dark'
    ? { grid: '#282E37', stripe: '#F1F1F20A', focus: '#F1F1F21F', border: '#363C47', active: '#F1F1F229' }
    : { grid: '#DFE1E4', stripe: '#6C75840A', focus: '#6C758429', border: '#CFD2D6', active: '#5F68771F' };
}
