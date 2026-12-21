/**
 * Tag drawn elements with their motion role. Draw code only says *what* an element is;
 * src/motion/engine.ts decides how it arrives.
 *
 *   motion(bars, 'bar', { i: (d, i) => i, o: (d) => (d.value < 0 ? 'top' : 'bottom'), key: (d) => d.id });
 *
 * Roles
 * - grid      grid line: draws across the plot (horizontal → from the left, vertical → from the bottom)
 * - baseline  zero / axis line: draws from the left
 * - axisline  x / y axis line (auto: `.domain`, lines directly in an axis group): draws from the origin
 *             as part of the body layer, before any data
 * - axis      tick label / axis title: rises in
 * - bar       bar or bar segment: grows from its origin `o` with a soft settle (`ax`/`ay`: from a shared
 *             point instead, so a whole stack rises as one bar)
 * - line      series line: traces with a riding head (`head: false` to turn the head off)
 * - area      area fill: revealed left → right with its line
 * - dot       point marker: pops; `x` (0…1 along the line) + `lane` (series index) times it to the head
 * - sweep     <g> of arcs (pie, donut, radial bars, gauge): clockwise reveal with a feathered edge (full
 *             rings add a rim glint; `data-m-glint="off"`); `cx`,`cy`,`r`,`start` optional;
 *             `span` (deg, e.g. 270) ends the sweep where the arcs end, `dir: 'ccw'` reverses it, `spanNeg`
 *             also grows the other way from `start` (negative values around a zero angle)
 * - cell      matrix / treemap / heatmap cell: waves in (order by `i`)
 * - link      sankey ribbon / network edge / connector: draws or wipes along its direction
 * - pop       node, bubble, chip, badge: pops from its centre (SVG marks ripple once; `data-m-ripple="off"`)
 * - radial    radar polygon / spoke: grows out of the centre `cx`,`cy` (`wipe: 'ring'` on a <g>: a disc
 *             reveals it from the centre instead of scaling, so dashed spokes keep their dashes)
 * - reveal    shown by a disc growing from `cx`,`cy` (radius `r`): dashed spokes and rings keep their dashes
 * - needle    gauge needle / pointer: rotates in from `from` degrees around `cx`,`cy`
 * - draw      stroke that draws without a head (gauge arc, whisker, outline, connector)
 * - label     value label / annotation: rises in once the data is in
 * - fade      anything that should only fade in late
 * - value     a figure: counts up from 0 (keeps prefix, suffix, decimals, commas)
 * - meter     progress / fill bar: grows from `o` (default left)
 * - rise, row (HTML) block or table row: rises in, staggered
 * - progress  a mark the chart paints itself (a canvas): the engine only keeps time, calling the callback given to
 *             `onMotionProgress` with 0…1 each frame from `marks + d` over `dur` (held at 0 until the chart is
 *             visible, 1 once done or cancelled); the chart draws each frame from it
 *
 * `key` makes the element travel to its new size/position when the data changes (instead of
 * dissolving). `d` adds a delay (ms), `dur` overrides the duration (ms). Elements of one role that
 * share a `slot` start together (a stack, a box and its whiskers); every role's stagger is capped.
 * Wipes (dashed `line`/`draw`, filled `link`, `area`) start from side `o` (default 'left').
 */
import type { Selection } from 'd3-selection';

import { STAGGER } from './tokens.js';

/**
 * The engine's own per-item stagger for a role with `n` members (engine.ts `stepFor`). Charts that set their
 * own schedule through `d` subtract it, so the engine's stagger does not add on top of theirs.
 */
export const engineStep = (n: number, step: number, cap: number = STAGGER.cap): number =>
  n <= 1 ? 0 : Math.min(step, cap / (n - 1));


export type MotionRole =
  | 'grid' | 'baseline' | 'axisline' | 'axis' | 'bar' | 'line' | 'area' | 'dot' | 'sweep' | 'cell' | 'link'
  | 'pop' | 'radial' | 'reveal' | 'needle' | 'draw' | 'label' | 'fade' | 'value' | 'meter' | 'rise' | 'row'
  | 'progress';

type Acc<D, T> = T | ((d: D, i: number) => T);

export interface MotionTagOptions<D> {
  i?: Acc<D, number>;
  o?: Acc<D, 'bottom' | 'top' | 'left' | 'right' | 'center'>;
  d?: Acc<D, number>;
  dur?: Acc<D, number>;
  key?: Acc<D, string | number>;
  x?: Acc<D, number>;
  lane?: Acc<D, number>;
  cx?: Acc<D, number>;
  cy?: Acc<D, number>;
  r?: Acc<D, number>;
  from?: Acc<D, number>;
  start?: Acc<D, number>;
  /** Grow from this point (user space) instead of the element's own edge, e.g. a stack's baseline. */
  ax?: Acc<D, number>;
  ay?: Acc<D, number>;
  /** Shared stagger slot: elements of one role with the same slot start together. */
  slot?: Acc<D, number>;
  /** Sweep only: degrees covered clockwise (default 360), the counter-direction span, and direction. */
  span?: Acc<D, number>;
  spanNeg?: Acc<D, number>;
  dir?: 'cw' | 'ccw';
  /** Radial only: reveal with a growing disc instead of scaling. */
  wipe?: 'ring';
  /** Update only: glide by position without resizing (labels, groups). */
  glide?: 'move';
  head?: boolean;
}

const ATTR: Record<string, string> = {
  i: 'data-m-i', o: 'data-m-o', d: 'data-m-d', dur: 'data-m-dur', key: 'data-m-key', x: 'data-m-x',
  lane: 'data-m-lane', cx: 'data-m-cx', cy: 'data-m-cy', r: 'data-m-r', from: 'data-m-from', start: 'data-m-start',
  ax: 'data-m-ax', ay: 'data-m-ay', slot: 'data-m-slot', span: 'data-m-span', spanNeg: 'data-m-span-neg',
  dir: 'data-m-dir', wipe: 'data-m-wipe', glide: 'data-m-glide',
};

/* eslint-disable @typescript-eslint/no-explicit-any -- d3 selections are generic over four types */
export function motion<S extends Selection<any, any, any, any>>(
  sel: S,
  role: MotionRole,
  opts: MotionTagOptions<S extends Selection<any, infer D, any, any> ? D : unknown> = {},
): S {
  sel.attr('data-m', role);
  for (const [k, attr] of Object.entries(ATTR)) {
    const v = (opts as Record<string, unknown>)[k];
    if (v === undefined) continue;
    sel.attr(attr, typeof v === 'function' ? (v as any) : String(v));
  }
  if (opts.head === false) sel.attr('data-m-head', 'off');
  return sel;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Tag a plain element (no d3). */
export function tagEl(el: Element, role: MotionRole, opts: Record<string, string | number | boolean> = {}): Element {
  el.setAttribute('data-m', role);
  for (const [k, v] of Object.entries(opts)) {
    if (k === 'head') { if (v === false) el.setAttribute('data-m-head', 'off'); continue; }
    const attr = ATTR[k];
    if (attr) el.setAttribute(attr, String(v));
  }
  return el;
}

const progressCallbacks = new WeakMap<Element, (p: number) => void>();

/**
 * Tag `el` with the `progress` role: during the entrance the engine calls `paint` every frame with the entrance's
 * progress, 0…1 (linear), for marks it cannot animate itself, such as arcs on a canvas that each grow on their own.
 */
export function onMotionProgress(
  el: Element,
  paint: (p: number) => void,
  opts: { d?: number; dur?: number } = {},
): Element {
  progressCallbacks.set(el, paint);
  return tagEl(el, 'progress', opts);
}

/** The paint callback `onMotionProgress` registered for `el` (engine side). */
export function motionProgressOf(el: Element): ((p: number) => void) | undefined {
  return progressCallbacks.get(el);
}
