import type { ResolvedMode } from '../../../context/resolve-mode.js';
import { sequentialPalette, type ChartStyleId } from '../../../utils/chart-theme.js';

/**
 * The eight shades, by `binOf` step: falling strongest → weakest, then rising weakest → strongest. Falling reads
 * sequential ramp 3 (orange in `default`), rising ramp 2 (teal), four steps each. In light, darker is a bigger
 * change; in dark the ramp turns round, so a bigger change is brighter against the background.
 */
export function dotStripShades(styleId: ChartStyleId, mode: ResolvedMode): string[] {
  const steps = mode === 'dark' ? [6, 4, 2, 0] : [1, 3, 5, 6];
  const pick = (ramp: string[]) => steps.map((k) => ramp[k]!);
  const falling = pick(sequentialPalette(styleId, 3));
  const rising = pick(sequentialPalette(styleId, 2));
  return [...[...falling].reverse(), ...rising];
}

/** Neutral paint that has no `WidgetTheme` field, from the client design-system tokens. */
export interface DotStripInk {
  /** `neutral.background.strongest`: a marked category, the balance line and its pill. */
  strong: string;
  /** `neutral.text.inverted.default`: the figure on the pill. */
  onStrong: string;
  /** `neutral.border.default`: an unchanged category. */
  flat: string;
  /** `neutral.background.transparent.weak`: a net-decline stretch. */
  band: string;
  /** `neutral.background.transparent.default`: the column under the pointer. */
  hover: string;
}

export function dotStripInk(mode: ResolvedMode): DotStripInk {
  return mode === 'dark'
    ? { strong: '#EFF0F1', onStrong: '#21262E', flat: '#5F6877', band: '#F1F1F214', hover: '#F1F1F21F' }
    : { strong: '#21262E', onStrong: '#EFF0F1', flat: '#8F95A0', band: '#6C75841F', hover: '#6C758429' };
}
