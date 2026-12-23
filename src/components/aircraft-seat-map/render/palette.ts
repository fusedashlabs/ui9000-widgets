import { lightTheme } from '@fuselab-creative/design-system';

import type { ResolvedMode } from '../../../context/resolve-mode.js';
import { DARK_THEME, DEFAULT_THEME, type WidgetTheme } from '../../../types/index.js';
import { sequentialPalette, type ChartStyleId } from '../../../utils/chart-theme.js';

/**
 * The map's colours, all from the design system: grays for the plane, its
 * indigo for free seats and galleys, its yellow for exits.
 *
 * A host's own scheme replaces them. Its surface and text colours carry the
 * grays: each keeps its place between the two. Its primary colour takes over
 * from the indigo; without one, a page style other than `default` does, with
 * its sequential ramp. Exits stay yellow in every scheme, so they always read
 * as exits.
 */

const { gray: GRAY, indigo: INDIGO, yellow: YELLOW } = lightTheme.colors.ui;

type Step = keyof typeof GRAY;

const same = (a: string | undefined, b: string | undefined) => a?.trim().toLowerCase() === b?.trim().toLowerCase();

const mix = (a: string, percent: number, b: string) => `color-mix(in srgb, ${a} ${percent}%, ${b})`;

/** Brightness of a `#rrggbb` colour, 0 to 765. */
const brightness = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16), 0);

/** The design system's grays, or their places between the host's own surface and text colours. */
function grays(theme: WidgetTheme, stock: WidgetTheme): (step: Step) => string {
  if (same(theme.surface, stock.surface) && same(theme.text, stock.text)) return (step) => GRAY[step];
  const from = brightness(stock.surface!);
  const to = brightness(stock.text);
  return (step) => {
    const share = Math.round(((brightness(GRAY[step]) - from) / (to - from)) * 100);
    return mix(theme.text, Math.min(100, Math.max(0, share)), theme.surface!);
  };
}

interface Accent {
  /** Free seats, and the backrest on them. */
  seat: string;
  back: string;
  /** Galleys and the zoom buttons' focus ring. */
  strong: string;
}

function accent(theme: WidgetTheme, stock: WidgetTheme, styleId: ChartStyleId, dark: boolean): Accent {
  const { primary } = theme;
  if (!same(primary, stock.primary)) {
    return dark
      ? { seat: primary, back: mix(primary, 25, 'white'), strong: mix(primary, 75, 'white') }
      : { seat: mix(primary, 30, 'white'), back: mix(primary, 80, 'black'), strong: primary };
  }
  if (styleId !== 'default') {
    const ramp = sequentialPalette(styleId);
    // light: not the palest steps, which some styles have too close to the gray of booked seats
    return dark ? { seat: ramp[5]!, back: ramp[0]!, strong: ramp[3]! } : { seat: ramp[2]!, back: ramp[6]!, strong: ramp[5]! };
  }
  return dark
    ? { seat: INDIGO['08'], back: INDIGO['03'], strong: INDIGO['06'] }
    : { seat: INDIGO['03'], back: INDIGO['09'], strong: INDIGO['07'] };
}

/** CSS variables for `seatMapStyles`, for one mode, host theme and page style. */
export function seatMapPalette(mode: ResolvedMode, theme: WidgetTheme, styleId: ChartStyleId): Record<string, string> {
  const dark = mode === 'dark';
  const stock = dark ? DARK_THEME : DEFAULT_THEME;
  const gray = grays(theme, stock);
  const { seat, back, strong } = accent(theme, stock, styleId, dark);
  const pick = (light: Step, night: Step) => gray(dark ? night : light);
  return {
    '--sm-panel': pick('01', '12'),
    '--sm-body': pick('02', '11'),
    '--sm-cowl': pick('03', '10'),
    '--sm-line': pick('11', '06'),
    '--sm-floor': theme.surface!,
    '--sm-floor-line': pick('06', '07'),
    '--sm-divider': pick('04', '09'),
    '--sm-number': pick('06', '06'),
    '--sm-ink': pick('07', '04'),
    '--sm-lavatory': pick('07', '06'),
    '--sm-arm': pick('06', '07'),
    '--sm-booked': pick('03', '10'),
    '--sm-booked-back': pick('01', '07'),
    '--sm-selected': pick('11', '01'),
    '--sm-selected-back': pick('03', '07'),
    '--sm-available': seat,
    '--sm-available-back': back,
    '--sm-galley': strong,
    '--graph-accent': strong,
    '--sm-exit': YELLOW['03'],
    '--sm-exit-line': YELLOW['06'],
    '--sm-exit-arrow': YELLOW['09'],
    '--sm-focus': dark ? YELLOW['03'] : YELLOW['06'],
  };
}
