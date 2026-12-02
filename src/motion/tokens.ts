/**
 * Motion tokens — the FuseDash data-viz motion language (ported from the RASED dashboard work).
 *
 * One sequence for every chart: the card settles → its title and legend arrive → the frame
 * (grid, axes) draws → the data builds (bars grow, lines trace, rings sweep, cells wave in) →
 * values count up. Quiet on updates: the old picture dissolves into the new one, marks glide
 * to their new size, numbers count from old to new. Resizing never replays anything.
 */

export const EASE = {
  /** Default deceleration for anything arriving (RASED `EO`). */
  out: 'cubic-bezier(.22,1,.36,1)',
  /** Symmetric, for things that draw across the frame (grid, sweeps) (RASED `EIO`). */
  inOut: 'cubic-bezier(.65,0,.35,1)',
  /** Gentle overshoot for marks that grow (bars, stems): settles, never bounces twice. */
  settle: 'cubic-bezier(.3,1.25,.5,1)',
  /** Pop for small marks (dots, nodes, chips) (RASED `BK`). */
  pop: 'cubic-bezier(.34,1.56,.64,1)',
  /** A pen drawing a line: quick start, long soft landing. */
  draw: 'cubic-bezier(.33,1,.68,1)',
  /** Leaving. */
  exit: 'cubic-bezier(.4,0,1,1)',
} as const;

/**
 * Phase start times (ms). Two layers: the **body** (card, axis lines, grid, labels) builds first and has
 * finished by ~600 ms; only then does the **content** (the data) start building on top of it.
 */
export const PHASE = {
  shell: 0,
  title: 60,
  legend: 120,
  axisLine: 60,
  grid: 110,
  axis: 150,
  /** layer 2: the data */
  marks: 600,
  overlay: 1240,
} as const;

/** Durations (ms). */
export const DUR = {
  shell: 460,
  title: 480,
  legendItem: 380,
  axisLine: 440,
  grid: 420,
  axis: 320,
  bar: 720,
  line: 1100,
  area: 1100,
  dot: 520,
  ripple: 760,
  sweep: 1050,
  cell: 520,
  link: 950,
  label: 380,
  value: 950,
  fade: 420,
  row: 520,
  needle: 1250,
  update: 560,
  crossfade: 280,
} as const;

/** Per-item stagger (ms) and the longest a whole group may take to finish staggering. */
export const STAGGER = {
  legend: 40,
  grid: 28,
  axis: 12,
  bar: 42,
  dot: 16,
  cell: 10,
  link: 30,
  label: 22,
  row: 45,
  cap: 560,
  /** body groups (grid, axis labels) stay inside the body layer */
  bodyCap: 150,
} as const;

/** Polish effects: how many marks get the richer treatment before a chart falls back to the plain one. */
export const RICH = {
  /** dots / bubbles / nodes that ripple when they land */
  ripples: 80,
  /** bars / cells that settle from a brighter tone */
  glow: 300,
  /** feathered (soft-edged) wipes per chart */
  feathers: 90,
} as const;

/** Small travel distances (px). */
export const TRAVEL = { s: 4, m: 10, l: 18 } as const;

export interface MotionSettings {
  /** 1 = normal; 4 = four times slower (design review). */
  speed: number;
  enabled: boolean;
}

declare global {
  // Set by the Storybook toolbar (Motion: Normal / Slow / Off). Hosts may set it too.
  var __FD_MOTION__: Partial<MotionSettings> | undefined;
}

/** Web Animations is what the engine runs on. Without it (jsdom, old webviews) charts render static. */
function canAnimate(): boolean {
  return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';
}

export function motionSettings(): MotionSettings {
  const g = globalThis.__FD_MOTION__ ?? {};
  const reduced =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    speed: g.speed && g.speed > 0 ? g.speed : 1,
    enabled: canAnimate() && (g.enabled ?? !reduced),
  };
}
