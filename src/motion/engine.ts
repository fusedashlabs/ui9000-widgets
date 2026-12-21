/**
 * The FuseDash motion engine. Draw code tags elements with a role (`data-m="bar"` …, see tag.ts);
 * the engine turns a freshly drawn chart into one entrance timeline, or blends an update.
 *
 * Every effect uses `fill: 'backwards'` (or removes itself): when the timeline ends — or is
 * cancelled — the chart is exactly its static render. Nothing is left in a half state.
 */
/* global ParentNode, Keyframe, FillMode */
import { DUR, EASE, PHASE, RICH, STAGGER, TRAVEL, type MotionSettings } from './tokens.js';
import { motionProgressOf } from './tag.js';

export type Origin = 'bottom' | 'top' | 'left' | 'right' | 'center';

/** One chart's entrance: Web Animations plus rAF-driven effects (counters, line heads). */
export class Timeline {
  readonly animations: Animation[] = [];
  private readonly tickers: Array<(elapsed: number) => boolean> = [];
  private readonly cleanups: Array<() => void> = [];
  private raf = 0;
  private t0 = 0;
  started = false;
  /** Total length (ms, after speed) — used to continue a timeline across a redraw. */
  length = 0;

  constructor(readonly speed: number) {}

  /** `endsAt` in unscaled ms (speed is applied here). */
  add(a: Animation, endsAt: number): Animation {
    a.pause();
    this.animations.push(a);
    this.length = Math.max(this.length, endsAt * this.speed);
    return a;
  }

  /** `fn(elapsed)` runs every frame until it returns false; `endsAt` in unscaled ms. */
  ticker(fn: (elapsed: number) => boolean, endsAt: number): void {
    this.tickers.push(fn);
    this.length = Math.max(this.length, endsAt * this.speed);
  }

  cleanup(fn: () => void): void {
    this.cleanups.push(fn);
  }

  /** Start (or continue from `offset` ms, e.g. after a mid-entrance redraw). */
  start(offset = 0): void {
    if (this.started) return;
    this.started = true;
    for (const a of this.animations) {
      a.currentTime = offset;
      a.play();
    }
    this.t0 = performance.now() - offset;
    const tick = (now: number) => {
      const elapsed = now - this.t0;
      let alive = false;
      for (const fn of this.tickers) alive = fn(elapsed) || alive;
      if (alive) this.raf = requestAnimationFrame(tick);
      else this.finish();
    };
    if (this.tickers.length) this.raf = requestAnimationFrame(tick);
    else void Promise.all(this.animations.map((a) => a.finished.catch(() => undefined))).then(() => this.finish());
  }

  elapsed(): number {
    return this.started ? performance.now() - this.t0 : 0;
  }

  get done(): boolean {
    return this.started && this.elapsed() >= this.length;
  }

  private finished = false;
  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    for (const fn of this.cleanups) fn();
  }

  cancel(): void {
    cancelAnimationFrame(this.raf);
    for (const a of this.animations) a.cancel();
    for (const fn of this.tickers) fn(Number.POSITIVE_INFINITY);
    this.finish();
  }
}

// ── helpers ──────────────────────────────────────────────────────────────────────────────────

/**
 * `fill` stays 'backwards' for the chart's own elements, so a finished effect leaves the static render.
 * Helper elements the engine adds and removes itself (a mask's moving edge, the update ghost) pass 'both':
 * they hold their end state until they are taken out, instead of snapping back for a frame or two first.
 */
type AnimOpts = { delay: number; duration: number; easing: string; fill?: FillMode };

function play(tl: Timeline, el: Element, keyframes: Keyframe[], o: AnimOpts): Animation {
  const s = tl.speed;
  const a = el.animate(keyframes, {
    delay: o.delay * s,
    duration: o.duration * s,
    easing: o.easing,
    fill: o.fill ?? 'backwards',
  });
  return tl.add(a, o.delay + o.duration);
}

/** An element's own SVG `transform` attribute as a CSS transform, so animations compose with it. */
function baseTransform(el: Element): string {
  if (!(el instanceof SVGGraphicsElement) || !el.hasAttribute('transform')) return '';
  const m = el.transform.baseVal.consolidate()?.matrix;
  return m ? `matrix(${m.a},${m.b},${m.c},${m.d},${m.e},${m.f}) ` : '';
}

const ORIGIN: Record<Origin, string> = {
  bottom: '50% 100%',
  top: '50% 0%',
  left: '0% 50%',
  right: '100% 50%',
  center: '50% 50%',
};

function num(el: Element, name: string, fallback: number): number {
  const v = (el as HTMLElement).dataset?.[name];
  const n = v == null ? NaN : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Spread `n` items over the role's stagger, never longer than the cap. */
function stepFor(n: number, step: number, cap: number = STAGGER.cap): number {
  return n <= 1 ? 0 : Math.min(step, cap / (n - 1));
}

/** cubic-bezier(x1,y1,x2,y2) as a JS easing, so rAF effects ride exactly with CSS ones. */
export function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-4) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}
const easeDraw = bezier(0.33, 1, 0.68, 1);
const easeOut = bezier(0.22, 1, 0.36, 1);

/**
 * Resting style + geometry of a tagged element. `buildEnter` measures every tagged element in one pass
 * *before* creating any animation: reading styles between `animate()` calls would force a style recalc
 * per element (a 4,700-cell matrix went from 59 ms to 1.2 s).
 */
interface Measured {
  opacity: number;
  dashed: boolean;
  filled: boolean;
  stroke: string;
  fill: string;
  /** the element already paints through a filter (glow) — polish filters must not replace it */
  filtered: boolean;
  length: number;
  /** getBBox in the element's own user space (roles that wipe, ripple or orient need it) */
  box: DOMRect | null;
  /** what the mark reads as (a <g> marker: its first shape), for ripples */
  color: string;
  strokeWidth: number;
}
let measured: Map<Element, Measured> | null = null;

/** The colour a mark reads as: a solid, non-white fill; else its solid stroke (hollow markers). */
function readableColor(fill: string, stroke: string): string {
  const solid = (c: string) => !!c && c !== 'none' && !c.startsWith('url') && c !== 'currentColor' && !/rgba?\([^)]*,\s*0\)$/.test(c);
  const whiteish = (c: string) => /rgb\(\s*2[3-5]\d,\s*2[3-5]\d,\s*2[3-5]\d\)/.test(c);
  if (solid(fill) && !whiteish(fill)) return fill;
  if (solid(stroke)) return stroke;
  return '';
}
const LENGTH_ROLES = new Set(['line', 'link', 'draw']);
const BOX_ROLES = new Set(['axisline', 'area', 'link', 'line', 'draw', 'dot', 'pop', 'bar']);

function measure(el: Element): Measured {
  const hit = measured?.get(el);
  if (hit) return hit;
  const cs = getComputedStyle(el);
  const o = parseFloat(cs.opacity);
  let length = 0;
  if (el instanceof SVGGeometryElement && LENGTH_ROLES.has(el.getAttribute('data-m') ?? '')) {
    try {
      length = el.getTotalLength();
    } catch {
      length = 0;
    }
  }
  let box: DOMRect | null = null;
  if (el instanceof SVGGraphicsElement && BOX_ROLES.has(el.getAttribute('data-m') ?? '')) {
    try {
      box = el.getBBox();
    } catch {
      box = null;
    }
  }
  let shape: CSSStyleDeclaration = cs;
  if (el instanceof SVGGElement) {
    const inner = el.querySelector('circle, ellipse, path, rect, polygon');
    if (inner) shape = getComputedStyle(inner);
  }
  const m: Measured = {
    color: readableColor(shape.fill, shape.stroke),
    strokeWidth: parseFloat(cs.strokeWidth) || 0,
    opacity: Number.isFinite(o) ? o : 1,
    dashed: !!cs.strokeDasharray && cs.strokeDasharray !== 'none',
    filled: cs.fill !== 'none' && cs.fill !== 'transparent' && cs.fill !== 'rgba(0, 0, 0, 0)',
    stroke: cs.stroke && cs.stroke !== 'none' ? cs.stroke : 'currentColor',
    fill: cs.fill,
    filtered: el.hasAttribute('filter') || (!!cs.filter && cs.filter !== 'none'),
    length,
    box,
  };
  measured?.set(el, m);
  return m;
}

function strokeColor(el: Element): string {
  return measure(el).stroke;
}

function isDashed(el: Element): boolean {
  return measure(el).dashed;
}

/** The element's own resting opacity: entrances end there, never at a flat 1 (faint marks don't flash). */
function own(el: Element): number {
  return measure(el).opacity;
}

function lengthOf(el: SVGGeometryElement): number {
  return measure(el).length || el.getTotalLength();
}

/** Clip-path start of a wipe that begins at side `o` (default: from the left). */
function wipeFrom(o: string | null | undefined, pad: number): string {
  const p = `${-pad}px`;
  switch (o) {
    case 'right': return `inset(${p} ${p} ${p} 100%)`;
    case 'top': return `inset(${p} ${p} 100% ${p})`;
    case 'bottom': return `inset(100% ${p} ${p} ${p})`;
    default: return `inset(${p} 100% ${p} ${p})`;
  }
}
const wipeTo = (pad: number) => `inset(${-pad}px ${-pad}px ${-pad}px ${-pad}px)`;

/**
 * Stagger offsets for one role group. Elements that share a `slot` start together (a stack, a box
 * and its whiskers); the whole group never takes longer than `cap` to get going.
 */
function stagger(els: Element[], step: number, cap: number = STAGGER.cap): (el: Element, i: number) => number {
  if (!els.some((el) => el.hasAttribute('data-m-slot'))) {
    const s = stepFor(els.length, step, cap);
    return (_el, i) => i * s;
  }
  const keyOf = (el: Element, i: number) => num(el, 'mSlot', i);
  const keys = [...new Set(els.map(keyOf))].sort((a, b) => a - b);
  const rank = new Map(keys.map((k, r) => [k, r] as [number, number]));
  const s = stepFor(keys.length, step, cap);
  return (el, i) => (rank.get(keyOf(el, i)) ?? 0) * s;
}

// ── numbers ──────────────────────────────────────────────────────────────────────────────────

const NUM = /-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/;

interface NumberText {
  node: Text;
  raw: string;
  value: number;
  format: (v: number) => string;
}

/** The first number in an element's text, with a formatter that keeps prefix, suffix, decimals, commas. */
export function readNumber(el: Element): NumberText | null {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const raw = n.nodeValue ?? '';
    const m = raw.match(NUM);
    if (!m || m.index == null) continue;
    const token = m[0];
    const value = Number(token.replace(/,/g, ''));
    if (!Number.isFinite(value)) continue;
    const dec = (token.split('.')[1] ?? '').length;
    const commas = token.includes(',');
    const pre = raw.slice(0, m.index), post = raw.slice(m.index + token.length);
    const format = (v: number) =>
      pre +
      (commas
        ? v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })
        : v.toFixed(dec)) +
      post;
    return { node: n, raw, value, format };
  }
  return null;
}

const counting = new WeakMap<Timeline, WeakSet<Element>>();

function countUp(tl: Timeline, el: Element, delay: number, duration: number, from = 0): void {
  // one count per figure per timeline: a second one would read the first one's 0 and land on it
  let seen = counting.get(tl);
  if (!seen) counting.set(tl, (seen = new WeakSet()));
  if (seen.has(el)) return;
  seen.add(el);
  const nt = readNumber(el);
  if (!nt) return;
  const s = tl.speed, d0 = delay * s, d1 = duration * s;
  // what this count last wrote: if the text is something else now, the widget rewrote it in place (template cards
  // keep their text nodes across data changes) and the count must not put its old figure back
  let wrote = (nt.node.nodeValue = nt.format(from));
  const write = (text: string) => (wrote = nt.node.nodeValue = text);
  tl.ticker((elapsed) => {
    if (!nt.node.isConnected || nt.node.nodeValue !== wrote) return false;
    const p = (elapsed - d0) / d1;
    if (p >= 1) {
      write(nt.raw); // always land on the real text, never a half-counted one
      return false;
    }
    write(nt.format(from + (nt.value - from) * easeOut(Math.max(0, p))));
    return true;
  }, delay + duration);
}

// ── role animations ──────────────────────────────────────────────────────────────────────────

const SVG_NS = 'http://www.w3.org/2000/svg';
let uid = 0;

/** A soft dot riding the tip of a line while it draws (same easing as the stroke). */
function headRide(tl: Timeline, path: SVGGeometryElement, delay: number, duration: number): void {
  const svg = path.ownerSVGElement;
  const parent = path.parentNode;
  if (!svg || !parent) return;
  const L = lengthOf(path);
  if (L < 40) return;
  const color = strokeColor(path);
  const g = document.createElementNS(SVG_NS, 'g');
  g.setAttribute('class', 'fd-motion-head');
  g.setAttribute('pointer-events', 'none');
  g.innerHTML = `<circle r="7" fill="${color}" opacity=".18"/><circle r="3.4" fill="${color}" stroke="var(--ui9000-color-surface,#fff)" stroke-width="1.5"/>`;
  g.style.opacity = '0';
  parent.appendChild(g);
  const s = tl.speed, d0 = delay * s, d1 = duration * s;
  tl.ticker((elapsed) => {
    if (!g.isConnected) return false;
    const p = (elapsed - d0) / d1;
    if (p < 0) return true;
    if (p >= 1.25) {
      g.remove();
      return false;
    }
    const pt = path.getPointAtLength(easeDraw(Math.min(1, p)) * L);
    g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
    g.style.opacity = String(p < 1 ? Math.min(1, p * 12) : Math.max(0, 1 - (p - 1) * 4));
    return true;
  }, delay + duration * 1.25);
  tl.cleanup(() => g.remove());
}

/** A clockwise reveal of a whole group (pie, donut, radial bars, gauges) through a ring mask. */
function sweep(tl: Timeline, g: SVGGraphicsElement, delay: number, duration: number): void {
  const svg = g.ownerSVGElement;
  if (!svg) return;
  const bb = g.getBBox();
  const cx = num(g, 'mCx', bb.x + bb.width / 2);
  const cy = num(g, 'mCy', bb.y + bb.height / 2);
  const R = num(g, 'mR', Math.hypot(Math.max(Math.abs(bb.x - cx), Math.abs(bb.x + bb.width - cx)), Math.max(Math.abs(bb.y - cy), Math.abs(bb.y + bb.height - cy))) + 4);
  const start = num(g, 'mStart', -90); // degrees; -90 = twelve o'clock
  const span = Math.min(360, Math.max(1, num(g, 'mSpan', 360))); // e.g. 270 for radial bars / gauges
  const spanNeg = Math.min(360, Math.max(0, num(g, 'mSpanNeg', 0))); // grows the other way from `start`
  const ccw = g.getAttribute('data-m-dir') === 'ccw';
  const id = `fd-sweep-${++uid}`;
  const mask = document.createElementNS(SVG_NS, 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', String(cx - R));
  mask.setAttribute('y', String(cy - R));
  mask.setAttribute('width', String(2 * R));
  mask.setAttribute('height', String(2 * R));
  // one ring per direction: its dash grows from `start` over `span` degrees with the sweep easing;
  // fainter rings a few degrees ahead feather the leading edge
  const ring = (deg: number, mirror: boolean, lead = 0, strength = 1): void => {
    const c = document.createElementNS(SVG_NS, 'circle');
    const L = (100 * deg) / 360;
    // a feather ring runs a constant `lead` degrees ahead of the edge (same easing, shifted dash)
    const ahead = (100 * lead) / 360;
    c.setAttribute('cx', String(cx));
    c.setAttribute('cy', String(cy));
    c.setAttribute('r', String(R / 2));
    c.setAttribute('fill', 'none');
    c.setAttribute('stroke', '#fff');
    if (strength < 1) c.setAttribute('stroke-opacity', String(strength));
    c.setAttribute('stroke-width', String(R));
    c.setAttribute('pathLength', '100');
    c.setAttribute('stroke-dasharray', `${L} 100`);
    c.setAttribute(
      'transform',
      mirror
        ? `translate(${cx} ${cy}) rotate(${start}) scale(1 -1) translate(${-cx} ${-cy})`
        : `rotate(${start} ${cx} ${cy})`,
    );
    mask.appendChild(c);
    play(tl, c, [{ strokeDashoffset: L - ahead }, { strokeDashoffset: -ahead }], { delay, duration, easing: EASE.inOut });
    if (lead > 0) {
      // fade the feather in so nothing shows ahead of a sweep that has not started yet
      play(tl, c, [{ strokeOpacity: 0 }, { strokeOpacity: strength, offset: 0.08 }, { strokeOpacity: strength }], {
        delay,
        duration,
        easing: 'linear',
      });
    }
  };
  const FEATHER: Array<[number, number]> = [[2, 0.72], [4, 0.56], [6, 0.42], [8, 0.29], [10, 0.17], [12, 0.07]];
  ring(span, ccw);
  FEATHER.forEach(([lead, k]) => ring(span, ccw, lead, k));
  if (spanNeg > 0) {
    ring(spanNeg, !ccw);
    FEATHER.forEach(([lead, k]) => ring(spanNeg, !ccw, lead, k));
  }
  // full rings (pie, donut, polar) get a soft glint riding the rim of the leading edge
  if (span >= 359 && g.getAttribute('data-m-glint') !== 'off') {
    const outer = Math.max(4, num(g, 'mR', R) - 8);
    const glint = document.createElementNS(SVG_NS, 'line');
    glint.setAttribute('class', 'fd-motion-glint');
    // a soft band of light (not a crisp line: slices already have white separators)
    glint.setAttribute('stroke', '#fff');
    glint.setAttribute('stroke-width', '6');
    glint.setAttribute('stroke-linecap', 'round');
    glint.setAttribute('pointer-events', 'none');
    glint.style.opacity = '0';
    glint.style.filter = 'blur(2.5px)';
    const gt = g.getAttribute('transform');
    if (gt) glint.setAttribute('transform', gt);
    (g.parentNode ?? svg).insertBefore(glint, g.nextSibling);
    const d0 = delay * tl.speed, d1 = duration * tl.speed;
    tl.ticker((elapsed) => {
      if (!glint.isConnected) return false;
      const p = (elapsed - d0) / d1;
      if (p >= 1) {
        glint.remove();
        return false;
      }
      if (p < 0) return true;
      const a = ((start + (ccw ? -1 : 1) * easeInOut(p) * span) * Math.PI) / 180;
      const r1 = outer * 0.78; // the rim only: never into a donut's hole
      glint.setAttribute('x1', (cx + Math.cos(a) * r1).toFixed(2));
      glint.setAttribute('y1', (cy + Math.sin(a) * r1).toFixed(2));
      glint.setAttribute('x2', (cx + Math.cos(a) * outer).toFixed(2));
      glint.setAttribute('y2', (cy + Math.sin(a) * outer).toFixed(2));
      glint.style.opacity = String(0.55 * Math.min(1, p * 10, (1 - p) * 6));
      return true;
    }, delay + duration);
    tl.cleanup(() => glint.remove());
  }
  (g.parentNode ?? svg).insertBefore(mask, g);
  const prev = g.getAttribute('mask');
  g.setAttribute('mask', `url(#${id})`);
  const restore = () => {
    if (prev == null) g.removeAttribute('mask');
    else g.setAttribute('mask', prev);
    mask.remove();
  };
  tl.ticker((elapsed) => {
    if (elapsed >= (delay + duration) * tl.speed + 30 || !g.isConnected) {
      restore();
      return false;
    }
    return true;
  }, delay + duration);
  tl.cleanup(restore);
}

/** A growing disc reveals a group from its centre outwards (dashed spokes keep their dashes). */
function ringWipe(tl: Timeline, g: SVGGraphicsElement, delay: number, duration: number): void {
  const svg = g.ownerSVGElement;
  if (!svg) return;
  const bb = g.getBBox();
  const cx = num(g, 'mCx', bb.x + bb.width / 2);
  const cy = num(g, 'mCy', bb.y + bb.height / 2);
  const R = num(g, 'mR', Math.hypot(Math.max(Math.abs(bb.x - cx), Math.abs(bb.x + bb.width - cx)), Math.max(Math.abs(bb.y - cy), Math.abs(bb.y + bb.height - cy))) + 4);
  const id = `fd-ring-${++uid}`;
  const mask = document.createElementNS(SVG_NS, 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', String(cx - R));
  mask.setAttribute('y', String(cy - R));
  mask.setAttribute('width', String(2 * R));
  mask.setAttribute('height', String(2 * R));
  const disc = document.createElementNS(SVG_NS, 'circle');
  disc.setAttribute('cx', String(cx));
  disc.setAttribute('cy', String(cy));
  disc.setAttribute('r', String(R));
  disc.setAttribute('fill', '#fff');
  mask.appendChild(disc);
  (g.parentNode ?? svg).insertBefore(mask, g);
  const prev = g.getAttribute('mask');
  g.setAttribute('mask', `url(#${id})`);
  play(tl, disc, [
    { transform: 'scale(0)', transformBox: 'view-box', transformOrigin: `${cx}px ${cy}px` },
    { transform: 'scale(1)', transformBox: 'view-box', transformOrigin: `${cx}px ${cy}px` },
  ], { delay, duration, easing: EASE.out });
  const restore = () => {
    if (prev == null) g.removeAttribute('mask');
    else g.setAttribute('mask', prev);
    mask.remove();
  };
  tl.ticker((elapsed) => {
    if (elapsed >= (delay + duration) * tl.speed + 30 || !g.isConnected) {
      restore();
      return false;
    }
    return true;
  }, delay + duration);
  tl.cleanup(restore);
}

// ── polish: soft edges, landing ripples, glows ──────────────────────────────────────────────────

const easeInOut = bezier(0.65, 0, 0.35, 1);
let featherBudget = 0;
let rippleBudget = 0;

/** "rgb(r, g, b)" or "#rrggbb" with an alpha; anything else (gradients, vars) → the theme primary. */
function tint(color: string, alpha: number): string {
  const m = color.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/);
  if (m) return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
  const h = color.match(/^#([0-9a-f]{6})$/i);
  if (h) {
    const n = parseInt(h[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
  return `color-mix(in srgb, var(--ui9000-color-primary, #473dd9) ${Math.round(alpha * 100)}%, transparent)`;
}

function markColor(m: Measured): string {
  return m.color;
}

/** Run `restore` once the effect window has passed (or the element left the page). */
function until(tl: Timeline, el: Element, endsAt: number, restore: () => void): void {
  tl.ticker((elapsed) => {
    if (elapsed >= endsAt * tl.speed + 30 || !el.isConnected) {
      restore();
      return false;
    }
    return true;
  }, endsAt);
  tl.cleanup(restore);
}

/**
 * A soft-edged wipe: the element is revealed through a mask whose leading edge is a gradient
 * (≈22 % of the travel), so fills and ribbons never show a hard, ruler-straight cut.
 * Returns false when it cannot apply (no box, an existing mask, budget spent) — callers fall back to a clip.
 */
function featherWipe(tl: Timeline, el: Element, side: string | null, delay: number, duration: number, easing: string): boolean {
  if (!(el instanceof SVGGraphicsElement) || featherBudget <= 0 || el.hasAttribute('mask')) return false;
  const bb = measure(el).box;
  const parent = el.parentNode;
  if (!bb || !parent || (bb.width < 1 && bb.height < 1)) return false;
  featherBudget--;
  const pad = 6;
  const x = bb.x - pad, y = bb.y - pad, w = bb.width + 2 * pad, h = bb.height + 2 * pad;
  const horizontal = side !== 'top' && side !== 'bottom';
  const travel = horizontal ? w : h;
  const F = Math.max(24, travel * 0.22);
  const id = `fd-feather-${++uid}`;
  const mask = document.createElementNS(SVG_NS, 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  mask.setAttribute('x', String(x));
  mask.setAttribute('y', String(y));
  mask.setAttribute('width', String(w));
  mask.setAttribute('height', String(h));
  const grad = document.createElementNS(SVG_NS, 'linearGradient');
  grad.setAttribute('id', `${id}-g`);
  grad.setAttribute('x1', '0');
  grad.setAttribute('y1', '0');
  grad.setAttribute('x2', horizontal ? '1' : '0');
  grad.setAttribute('y2', horizontal ? '0' : '1');
  const solidTo = travel / (travel + F);
  // the soft edge leads: on the far side of the travel direction
  const leadsAtEnd = side !== 'right' && side !== 'bottom';
  const stops: Array<[number, number]> = leadsAtEnd ? [[0, 1], [solidTo, 1], [1, 0]] : [[0, 0], [1 - solidTo, 1], [1, 1]];
  for (const [offset, opacity] of stops) {
    const st = document.createElementNS(SVG_NS, 'stop');
    st.setAttribute('offset', String(offset));
    st.setAttribute('stop-color', '#fff');
    st.setAttribute('stop-opacity', String(opacity));
    grad.appendChild(st);
  }
  const rect = document.createElementNS(SVG_NS, 'rect');
  const len = travel + F;
  if (horizontal) {
    rect.setAttribute('x', String(leadsAtEnd ? x - len : x + w));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(len));
    rect.setAttribute('height', String(h));
  } else {
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(leadsAtEnd ? y - len : y + h));
    rect.setAttribute('width', String(w));
    rect.setAttribute('height', String(len));
  }
  rect.setAttribute('fill', `url(#${id}-g)`);
  mask.append(grad, rect);
  parent.insertBefore(mask, el);
  el.setAttribute('mask', `url(#${id})`);
  const dx = horizontal ? (leadsAtEnd ? len : -len) : 0;
  const dy = horizontal ? 0 : leadsAtEnd ? len : -len;
  // 'both': at rest the rect sits off the element (hiding it); it must stay where it ended until the mask goes
  play(tl, rect, [{ transform: 'translate(0px, 0px)' }, { transform: `translate(${dx}px, ${dy}px)` }], { delay, duration, easing, fill: 'both' });
  until(tl, el, delay + duration, () => {
    if (el.getAttribute('mask') === `url(#${id})`) el.removeAttribute('mask');
    mask.remove();
  });
  return true;
}

/** One quiet ring that spreads from a mark as it lands (dots, bubbles, nodes). */
function ripple(tl: Timeline, el: Element, delay: number): void {
  if (!(el instanceof SVGGraphicsElement) || rippleBudget <= 0) return;
  const m = measure(el);
  const bb = m.box;
  const parent = el.parentNode;
  const color = markColor(m);
  if (!bb || !parent || !color || bb.width < 1) return;
  rippleBudget--;
  const r = Math.max(3, Math.min(bb.width, bb.height) / 2);
  const grow = (r + Math.min(12, Math.max(6, r * 0.35))) / r;
  const ring = document.createElementNS(SVG_NS, 'circle');
  ring.setAttribute('class', 'fd-motion-ripple');
  ring.setAttribute('cx', String(bb.x + bb.width / 2));
  ring.setAttribute('cy', String(bb.y + bb.height / 2));
  ring.setAttribute('r', String(r));
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', color);
  ring.setAttribute('stroke-width', '1');
  ring.setAttribute('vector-effect', 'non-scaling-stroke');
  ring.setAttribute('pointer-events', 'none');
  ring.setAttribute('opacity', '0');
  const t = el.getAttribute('transform');
  if (t) ring.setAttribute('transform', t);
  parent.insertBefore(ring, el);
  const base = baseTransform(ring);
  play(tl, ring, [
    { opacity: 0, transform: `${base}scale(1)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
    { opacity: 0.4, offset: 0.12 },
    { opacity: 0, transform: `${base}scale(${grow})`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
  ], { delay, duration: DUR.ripple, easing: EASE.out });
  until(tl, ring, delay + DUR.ripple, () => ring.remove());
}

/**
 * A soft light rides the growing tip of a standalone bar (same easing as the bar, so it stays on the
 * edge) and fades as the bar lands.
 */
function tipLight(tl: Timeline, bar: Element, o: Origin, delay: number, duration: number): void {
  if (!(bar instanceof SVGGraphicsElement)) return;
  const bb = measure(bar).box;
  const parent = bar.parentNode;
  if (!bb || !parent || bb.width < 2 || bb.height < 2) return;
  const vertical = o === 'bottom' || o === 'top';
  const along = vertical ? bb.height : bb.width;
  if (along < 14) return;
  const thick = Math.min(12, along * 0.35);
  const id = `fd-tip-${++uid}`;
  const grad = document.createElementNS(SVG_NS, 'linearGradient');
  grad.setAttribute('id', id);
  grad.setAttribute('x1', o === 'left' ? '1' : '0');
  grad.setAttribute('y1', o === 'bottom' ? '0' : '0');
  grad.setAttribute('x2', o === 'left' ? '0' : o === 'right' ? '1' : '0');
  grad.setAttribute('y2', o === 'bottom' ? '1' : o === 'top' ? '0' : '0');
  if (o === 'top') {
    grad.setAttribute('y1', '1');
    grad.setAttribute('y2', '0');
  }
  if (o === 'right') {
    grad.setAttribute('x1', '0');
    grad.setAttribute('x2', '1');
  }
  for (const [offset, a] of [[0, 0.62], [1, 0]] as const) {
    const st = document.createElementNS(SVG_NS, 'stop');
    st.setAttribute('offset', String(offset));
    st.setAttribute('stop-color', '#fff');
    st.setAttribute('stop-opacity', String(a));
    grad.appendChild(st);
  }
  const light = document.createElementNS(SVG_NS, 'rect');
  light.setAttribute('class', 'fd-motion-tip');
  light.setAttribute('pointer-events', 'none');
  light.setAttribute('fill', `url(#${id})`);
  light.setAttribute('opacity', '0');
  // final tip position (the far edge from the origin), and how far it travels from the origin
  if (vertical) {
    light.setAttribute('x', String(bb.x + 0.5));
    light.setAttribute('width', String(Math.max(0, bb.width - 1)));
    light.setAttribute('height', String(thick));
    light.setAttribute('y', String(o === 'bottom' ? bb.y : bb.y + bb.height - thick));
  } else {
    light.setAttribute('y', String(bb.y + 0.5));
    light.setAttribute('height', String(Math.max(0, bb.height - 1)));
    light.setAttribute('width', String(thick));
    light.setAttribute('x', String(o === 'left' ? bb.x + bb.width - thick : bb.x));
  }
  const t = bar.getAttribute('transform');
  if (t) light.setAttribute('transform', t);
  parent.insertBefore(grad, bar);
  parent.insertBefore(light, bar.nextSibling);
  const from =
    o === 'bottom' ? `translate(0px, ${along}px)` : o === 'top' ? `translate(0px, ${-along}px)` : o === 'left' ? `translate(${-along}px, 0px)` : `translate(${along}px, 0px)`;
  const base = baseTransform(light);
  play(tl, light, [{ transform: `${base}${from}` }, { transform: `${base}translate(0px, 0px)` }], { delay, duration, easing: EASE.settle });
  play(tl, light, [
    { opacity: 0 },
    { opacity: 1, offset: 0.12 },
    { opacity: 0.9, offset: 0.6 },
    { opacity: 0 },
  ], { delay, duration: duration + 220, easing: 'linear' });
  until(tl, light, delay + duration + 220, () => {
    light.remove();
    grad.remove();
  });
}

/** Marks arrive a touch brighter and settle into their real colour. */
function settleGlow(tl: Timeline, el: Element, delay: number, duration: number, lift = 1.3): void {
  if (measure(el).filtered) return;
  play(tl, el, [
    { filter: `brightness(${lift}) saturate(1.08)` },
    { filter: 'brightness(1) saturate(1)' },
  ], { delay, duration, easing: EASE.out });
}

// ── the entrance ────────────────────────────────────────────────────────────────────────────

export interface EnterScope {
  /** Shadow root (or any root) holding the card chrome: `.widget-shell`, title, legend. */
  shell?: ParentNode | null;
  /** Where the drawn marks live (the chart root). Defaults to `shell`. */
  marks: ParentNode;
}

const byRole = (root: ParentNode, role: string) =>
  [...root.querySelectorAll<Element>(`[data-m="${role}"]`)].filter((el) => !el.closest('.fd-motion-ghost'));

const ordered = (els: Element[]) =>
  els
    .map((el, i) => ({ el, k: num(el, 'mI', i) }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.el);

/**
 * Frame elements most charts already name consistently get their role without per-chart code:
 * grid lines, baselines, axis tick labels and titles. Explicit `data-m` always wins.
 */
function autoTag(root: ParentNode): void {
  root.querySelectorAll('.baseline:not([data-m])').forEach((el) => el.setAttribute('data-m', 'baseline'));
  // the x / y axis lines belong to the body: they draw out from the origin before the data arrives
  root
    .querySelectorAll('.domain:not([data-m]), [class*="axis"] > line:not([data-m]), line[class*="axis-line"]:not([data-m])')
    .forEach((el) => el.setAttribute('data-m', 'axisline'));
  root.querySelectorAll('[class*="axis"] .tick line:not([data-m])').forEach((el) => el.setAttribute('data-m', 'axis'));
  root
    .querySelectorAll('[class*="grid"] line:not([data-m]), line[class*="grid"]:not([data-m])')
    .forEach((el) => el.setAttribute('data-m', 'grid'));
  root
    .querySelectorAll('[class*="axis"] text:not([data-m]), text[class*="axis"]:not([data-m])')
    .forEach((el) => el.setAttribute('data-m', 'axis'));
}

export function buildEnter(scope: EnterScope, settings: MotionSettings): Timeline {
  const tl = new Timeline(settings.speed);
  const shell = scope.shell;
  const root = scope.marks;
  autoTag(root);
  // frame pieces that live outside the marks root (e.g. a bottom axis pinned under a scrolling plot)
  if (shell && shell !== root) autoTag(shell);
  const outside = (els: Element[]) => (shell && shell !== root ? els.filter((el) => !root.contains(el)) : []);
  // measure everything first (one style pass), then animate
  measured = new Map();
  root.querySelectorAll('[data-m]').forEach((el) => measure(el));
  if (shell && shell !== root) outside([...shell.querySelectorAll('[data-m]')]).forEach((el) => measure(el));
  try {
    buildRoles(tl, shell ?? null, root, outside);
  } finally {
    measured = null;
  }
  return tl;
}

function buildRoles(
  tl: Timeline,
  shell: ParentNode | null,
  root: ParentNode,
  outside: (els: Element[]) => Element[],
): void {
  featherBudget = RICH.feathers;
  rippleBudget = RICH.ripples;

  // 1 · the card settles in, its title and legend arrive
  if (shell) {
    const card = shell.querySelector('.widget-shell');
    if (card && getComputedStyle(card).borderStyle !== 'none') {
      play(tl, card, [
        { opacity: 0, transform: `translateY(${TRAVEL.m}px) scale(.985)` },
        { opacity: 1, transform: 'none' },
      ], { delay: PHASE.shell, duration: DUR.shell, easing: EASE.out });
    }
    shell.querySelectorAll('.widget-title, .widget-subtitle').forEach((t, i) =>
      play(tl, t, [
        { opacity: 0, clipPath: 'inset(-6px 100% -6px 0px)', filter: 'blur(3px)', transform: 'translateY(3px)' },
        { opacity: 1, clipPath: 'inset(-6px 0% -6px 0px)', filter: 'blur(0px)', transform: 'none' },
      ], { delay: PHASE.title + i * 70, duration: DUR.title, easing: EASE.out }),
    );
    shell.querySelectorAll('.widget-actions').forEach((a) =>
      play(tl, a, [{ opacity: 0 }, { opacity: 1 }], { delay: PHASE.title + 120, duration: 360, easing: EASE.out }),
    );
    const legend = [...shell.querySelectorAll('.chart-legend .legend-title, .chart-legend .legend-item, .legend-palette')];
    legend.forEach((it, i) =>
      play(tl, it, [
        { opacity: 0, transform: `translateY(${TRAVEL.s}px)` },
        { opacity: 1, transform: 'none' },
      ], { delay: PHASE.legend + i * stepFor(legend.length, STAGGER.legend, 360), duration: DUR.legendItem, easing: EASE.out }),
    );
    // HTML blocks inside template-rendered widgets (cards, rows, KPI tiles)
    const rises = ordered(byRole(shell, 'rise'));
    const riseAt = stagger(rises, STAGGER.row);
    rises.forEach((el, i) =>
      play(tl, el, [
        { opacity: 0, transform: `translateY(${TRAVEL.m}px)`, filter: 'blur(4px)' },
        { opacity: own(el), transform: 'none', filter: 'blur(0px)' },
      ], { delay: num(el, 'mD', PHASE.axis) + riseAt(el, i), duration: DUR.row, easing: EASE.out }),
    );
    const rows = ordered(byRole(shell, 'row'));
    const rowAt = stagger(rows, STAGGER.row);
    rows.forEach((el, i) =>
      play(tl, el, [
        { opacity: 0, transform: `translateY(${TRAVEL.s + 2}px)` },
        { opacity: own(el), transform: 'none' },
      ], { delay: num(el, 'mD', PHASE.marks) + rowAt(el, i), duration: DUR.row, easing: EASE.out }),
    );
  }

  // 2 · layer one, the body: axis lines draw out from the origin, the grid draws across, labels rise —
  //     all of it settled before the data starts (PHASE.marks)
  const axisLines = [...byRole(root, 'axisline'), ...outside(shell ? byRole(shell, 'axisline') : [])];
  axisLines.forEach((l) => {
    const bb = measure(l).box;
    const vertical = !!bb && bb.height > bb.width;
    const side = l.getAttribute('data-m-o') ?? (vertical ? 'bottom' : 'left');
    play(tl, l, [{ clipPath: wipeFrom(side, 3) }, { clipPath: wipeTo(3) }], {
      delay: PHASE.axisLine + (vertical ? 0 : 40),
      duration: DUR.axisLine,
      easing: EASE.inOut,
    });
  });

  const grid = byRole(root, 'grid');
  const horiz = grid.filter((l) => l.getAttribute('y1') === l.getAttribute('y2'));
  const vert = grid.filter((l) => !horiz.includes(l));
  // grid lines are often dashed: reveal them with a clip so the dash pattern never squashes
  horiz
    .sort((a, b) => Number(b.getAttribute('y1')) - Number(a.getAttribute('y1')))
    .forEach((l, i) =>
      play(tl, l, [
        { clipPath: 'inset(-3px 100% -3px -3px)' },
        { clipPath: 'inset(-3px -3px -3px -3px)' },
      ], { delay: PHASE.grid + i * stepFor(horiz.length, STAGGER.grid, STAGGER.bodyCap), duration: DUR.grid, easing: EASE.inOut }),
    );
  vert
    .sort((a, b) => Number(a.getAttribute('x1')) - Number(b.getAttribute('x1')))
    .forEach((l, i) =>
      play(tl, l, [
        { clipPath: 'inset(100% -3px -3px -3px)' },
        { clipPath: 'inset(-3px -3px -3px -3px)' },
      ], { delay: PHASE.grid + 30 + i * stepFor(vert.length, STAGGER.grid, STAGGER.bodyCap), duration: DUR.grid, easing: EASE.inOut }),
    );

  const baselines = byRole(root, 'baseline');
  baselines.forEach((l) => {
    const vertical = l.getAttribute('x1') != null && l.getAttribute('x1') === l.getAttribute('x2');
    play(tl, l, [
      { clipPath: vertical ? 'inset(100% -3px -3px -3px)' : 'inset(-3px 100% -3px -3px)' },
      { clipPath: 'inset(-3px -3px -3px -3px)' },
    ], { delay: PHASE.grid, duration: DUR.grid + 80, easing: EASE.inOut });
  });

  const axis = ordered([...byRole(root, 'axis'), ...outside(shell ? byRole(shell, 'axis') : [])]);
  const axisAt = stagger(axis, STAGGER.axis, STAGGER.bodyCap);
  axis.forEach((t, i) =>
    play(tl, t, [
      { opacity: 0, transform: `${baseTransform(t)}translateY(${TRAVEL.s}px)` },
      { opacity: own(t), transform: `${baseTransform(t)}translateY(0px)` },
    ], { delay: PHASE.axis + axisAt(t, i), duration: DUR.axis, easing: EASE.out }),
  );

  // 3 · the data builds
  const marks = PHASE.marks;

  const bars = ordered(byRole(root, 'bar'));
  const barAt = stagger(bars, STAGGER.bar);
  bars.forEach((b, i) => {
    const o = ((b as HTMLElement).dataset.mO as Origin) || 'bottom';
    const axisFn = o === 'left' || o === 'right' ? 'scaleX' : o === 'center' ? 'scale' : 'scaleY';
    const base = baseTransform(b);
    const ax = num(b, 'mAx', NaN), ay = num(b, 'mAy', NaN);
    const anchored = Number.isFinite(ax) || Number.isFinite(ay);
    const box = anchored ? 'view-box' : 'fill-box';
    const origin = anchored ? `${Number.isFinite(ax) ? ax : 0}px ${Number.isFinite(ay) ? ay : 0}px` : ORIGIN[o];
    const delay = marks + num(b, 'mD', 0) + barAt(b, i);
    const duration = num(b, 'mDur', DUR.bar);
    play(tl, b, [
      { transform: `${base}${axisFn}(0)`, transformBox: box, transformOrigin: origin },
      { transform: `${base}${axisFn}(1)`, transformBox: box, transformOrigin: origin },
    ], { delay, duration, easing: EASE.settle });
    if (bars.length <= RICH.glow) settleGlow(tl, b, delay, duration + 260);
    if (!anchored && bars.length <= 60 && o !== 'center') tipLight(tl, b, o, delay, duration);
  });

  const lines = ordered(byRole(root, 'line'));
  const lineStep = stepFor(lines.length, 160, 480);
  const lineAt = stagger(lines, 160, 480);
  const lineStart = (i: number, el: Element) => marks + num(el, 'mD', 0) + lineAt(el, i);
  lines.forEach((p, i) => {
    const delay = lineStart(i, p);
    const duration = num(p, 'mDur', DUR.line);
    if (p instanceof SVGGeometryElement && !isDashed(p)) {
      const L = lengthOf(p);
      const o = own(p);
      play(tl, p, [
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: L, opacity: 0 },
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: L * 0.995, opacity: o, offset: 0.02 },
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0, opacity: o },
      ], { delay, duration, easing: EASE.draw });
      if (p.getAttribute('data-m-head') !== 'off') {
        headRide(tl, p, delay, duration);
        // a soft glow follows the pen and fades once the line has landed
        const c = strokeColor(p);
        if (lines.length <= 8 && !measure(p).filtered && c !== 'currentColor') {
          play(tl, p, [
            { filter: `drop-shadow(0 0 0px ${tint(c, 0)})` },
            { filter: `drop-shadow(0 0 4px ${tint(c, 0.5)})`, offset: 0.25 },
            { filter: `drop-shadow(0 0 4px ${tint(c, 0.45)})`, offset: 0.8 },
            { filter: `drop-shadow(0 0 0px ${tint(c, 0)})` },
          ], { delay, duration: duration + 320, easing: 'linear' });
        }
      }
    } else if (!featherWipe(tl, p, p.getAttribute('data-m-o'), delay, duration, EASE.draw)) {
      play(tl, p, [{ clipPath: wipeFrom(p.getAttribute('data-m-o'), 8) }, { clipPath: wipeTo(8) }], {
        delay,
        duration,
        easing: EASE.draw,
      });
    }
  });

  const areas = ordered(byRole(root, 'area'));
  const areaAt = stagger(areas, 160, 480);
  areas.forEach((a, i) => {
    const delay = marks + num(a, 'mD', 0) + areaAt(a, i) + 40;
    const duration = num(a, 'mDur', DUR.area);
    if (featherWipe(tl, a, a.getAttribute('data-m-o'), delay, duration, EASE.draw)) {
      play(tl, a, [{ opacity: 0.35 * own(a) }, { opacity: own(a) }], { delay, duration, easing: EASE.out });
    } else {
      play(tl, a, [
        { clipPath: wipeFrom(a.getAttribute('data-m-o'), 2), opacity: 0.35 * own(a) },
        { clipPath: wipeTo(2), opacity: own(a) },
      ], { delay, duration, easing: EASE.draw });
    }
  });

  // dots: when they sit on a line (data-m-x = 0…1 along it), they pop as the head passes
  const dots = ordered(byRole(root, 'dot'));
  const dotAt = stagger(dots, STAGGER.dot);
  dots.forEach((d, i) => {
    const frac = num(d, 'mX', NaN);
    const lane = num(d, 'mLane', 0);
    let delay: number;
    if (Number.isFinite(frac)) {
      // invert the draw easing: when does the head reach this fraction of the line?
      let lo = 0, hi = 1;
      for (let k = 0; k < 18; k++) {
        const mid = (lo + hi) / 2;
        if (easeDraw(mid) < frac) lo = mid; else hi = mid;
      }
      delay = marks + lane * lineStep + num(d, 'mD', 0) + hi * DUR.line - 40;
    } else {
      delay = marks + num(d, 'mD', 120) + dotAt(d, i);
    }
    const base = baseTransform(d);
    play(tl, d, [
      { opacity: 0, transform: `${base}scale(0)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
      { opacity: own(d), offset: 0.35 },
      { opacity: own(d), transform: `${base}scale(1)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
    ], { delay, duration: DUR.dot, easing: EASE.pop });
    if (dots.length <= 30) ripple(tl, d, delay + DUR.dot * 0.3);
  });

  const sweeps = ordered(byRole(root, 'sweep'));
  const sweepAt = stagger(sweeps, 120, 360);
  sweeps.forEach((g, i) => {
    if (g instanceof SVGGraphicsElement) sweep(tl, g, marks + num(g, 'mD', 0) + sweepAt(g, i), num(g, 'mDur', DUR.sweep));
  });

  const cells = ordered(byRole(root, 'cell'));
  const cellAt = stagger(cells, STAGGER.cell, 620);
  cells.forEach((c, i) => {
    const base = baseTransform(c);
    const delay = marks + num(c, 'mD', 0) + cellAt(c, i);
    play(tl, c, [
      { opacity: 0, transform: `${base}scale(.86)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
      { opacity: own(c), transform: `${base}scale(1)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
    ], { delay, duration: DUR.cell, easing: EASE.out });
    if (cells.length <= RICH.glow) settleGlow(tl, c, delay, DUR.cell + 240, 1.22);
  });

  const links = ordered(byRole(root, 'link'));
  const linkAt = stagger(links, STAGGER.link, 520);
  links.forEach((l, i) => {
    const delay = marks + num(l, 'mD', 120) + linkAt(l, i);
    const filled = measure(l).filled;
    // thin strokes draw along their path; thick ribbons (sankey) get the soft-edged wipe instead of a hard front
    const ribbon = !filled && measure(l).strokeWidth >= 6;
    if (l instanceof SVGGeometryElement && !filled && !isDashed(l) && !(ribbon && featherBudget > 0)) {
      const L = lengthOf(l);
      play(tl, l, [
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: L },
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 },
      ], { delay, duration: DUR.link, easing: EASE.draw });
    } else if (featherWipe(tl, l, l.getAttribute('data-m-o'), delay, DUR.link, EASE.draw)) {
      play(tl, l, [{ opacity: 0.4 * own(l) }, { opacity: own(l) }], { delay, duration: DUR.link, easing: EASE.out });
    } else {
      play(tl, l, [
        { clipPath: wipeFrom(l.getAttribute('data-m-o'), 4), opacity: 0.4 * own(l) },
        { clipPath: wipeTo(4), opacity: own(l) },
      ], { delay, duration: DUR.link, easing: EASE.draw });
    }
  });

  const pops = ordered(byRole(root, 'pop'));
  const popAt = stagger(pops, 40);
  pops.forEach((p, i) => {
    const base = baseTransform(p);
    const delay = marks + num(p, 'mD', 0) + popAt(p, i);
    const duration = num(p, 'mDur', 520);
    play(tl, p, [
      { opacity: 0, transform: `${base}scale(.2)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
      { opacity: own(p), offset: 0.35 },
      { opacity: own(p), transform: `${base}scale(1)`, transformBox: 'fill-box', transformOrigin: '50% 50%' },
    ], { delay, duration, easing: EASE.pop });
    if (p.getAttribute('data-m-ripple') !== 'off') ripple(tl, p, delay + duration * 0.3);
  });

  // radial things grow out of their centre (radar polygons, spokes); centre in user space
  const radials = ordered(byRole(root, 'radial'));
  const radialAt = stagger(radials, 140, 420);
  radials.forEach((r, i) => {
    if (r.getAttribute('data-m-wipe') === 'ring' && r instanceof SVGGraphicsElement) {
      ringWipe(tl, r, marks + num(r, 'mD', 0) + radialAt(r, i), num(r, 'mDur', 760));
      return;
    }
    const cx = num(r, 'mCx', 0), cy = num(r, 'mCy', 0);
    const base = baseTransform(r);
    play(tl, r, [
      { opacity: 0, transform: `${base}scale(0)`, transformBox: 'view-box', transformOrigin: `${cx}px ${cy}px` },
      { opacity: own(r), transform: `${base}scale(1)`, transformBox: 'view-box', transformOrigin: `${cx}px ${cy}px` },
    ], { delay: marks + num(r, 'mD', 0) + radialAt(r, i), duration: num(r, 'mDur', 760), easing: EASE.settle });
  });

  // disc reveals from a centre (dashed spokes, rings): nothing scales, dashes stay crisp
  const reveals = ordered(byRole(root, 'reveal'));
  const revealAt = stagger(reveals, 90, 420);
  reveals.forEach((r, i) => {
    if (r instanceof SVGGraphicsElement) ringWipe(tl, r, marks + num(r, 'mD', 0) + revealAt(r, i), num(r, 'mDur', 620));
  });

  // needles / pointers rotate in from a start angle around a centre (user space)
  byRole(root, 'needle').forEach((n) => {
    const cx = num(n, 'mCx', 0), cy = num(n, 'mCy', 0), from = num(n, 'mFrom', -90);
    const base = baseTransform(n);
    play(tl, n, [
      { transform: `${base}rotate(${from}deg)`, transformBox: 'view-box', transformOrigin: `${cx}px ${cy}px` },
      { transform: `${base}rotate(0deg)`, transformBox: 'view-box', transformOrigin: `${cx}px ${cy}px` },
    ], { delay: marks + num(n, 'mD', 0), duration: num(n, 'mDur', DUR.needle), easing: EASE.settle });
  });

  // strokes that draw without a head (gauge arcs, whiskers, connectors, outlines)
  const draws = ordered(byRole(root, 'draw'));
  const drawAt = stagger(draws, 60, 480);
  draws.forEach((p, i) => {
    const delay = marks + num(p, 'mD', 0) + drawAt(p, i);
    if (p instanceof SVGGeometryElement && !isDashed(p)) {
      const L = lengthOf(p);
      play(tl, p, [
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: L },
        { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 },
      ], { delay, duration: num(p, 'mDur', 800), easing: EASE.draw });
    } else if (!featherWipe(tl, p, p.getAttribute('data-m-o'), delay, num(p, 'mDur', 800), EASE.draw)) {
      // dashed strokes wipe in from side `o` (default left) so their dashes never squash
      play(tl, p, [{ clipPath: wipeFrom(p.getAttribute('data-m-o'), 3) }, { clipPath: wipeTo(3) }], {
        delay,
        duration: num(p, 'mDur', 800),
        easing: EASE.draw,
      });
    }
  });

  // marks the chart paints itself (a canvas): the engine keeps time, the chart draws each frame
  byRole(root, 'progress').forEach((el) => {
    const paint = motionProgressOf(el);
    if (!paint) return;
    const delay = marks + num(el, 'mD', 0);
    const duration = Math.max(1, num(el, 'mDur', DUR.link));
    const s = tl.speed;
    // nothing drawn yet: the entrance may be held until the chart scrolls into view
    paint(0);
    tl.ticker((elapsed) => {
      if (!el.isConnected && Number.isFinite(elapsed)) return false;
      const p = Math.min(1, Math.max(0, (elapsed - delay * s) / (duration * s)));
      paint(p);
      return p < 1;
    }, delay + duration);
  });

  // labels and annotations arrive once the data is in
  const labels = ordered(byRole(root, 'label'));
  const labelAt = stagger(labels, STAGGER.label, 420);
  labels.forEach((t, i) => {
    const base = baseTransform(t);
    play(tl, t, [
      { opacity: 0, transform: `${base}translateY(${TRAVEL.s}px)` },
      { opacity: own(t), transform: `${base}translateY(0px)` },
    ], { delay: num(t, 'mD', PHASE.overlay - 300) + labelAt(t, i), duration: DUR.label, easing: EASE.out });
  });

  const fades = ordered(byRole(root, 'fade'));
  const fadeAt = stagger(fades, 40, 400);
  fades.forEach((f, i) =>
    play(tl, f, [{ opacity: 0 }, { opacity: own(f) }], { delay: num(f, 'mD', PHASE.overlay) + fadeAt(f, i), duration: num(f, 'mDur', DUR.fade), easing: EASE.out }),
  );

  // figures count up where they stand
  const values = ordered([...byRole(root, 'value'), ...outside(shell ? byRole(shell, 'value') : [])]);
  const valueAt = stagger(values, 50, 400);
  values.forEach((v, i) => {
    const delay = num(v, 'mD', PHASE.marks + 60) + valueAt(v, i);
    play(tl, v, [{ opacity: 0 }, { opacity: own(v) }], { delay, duration: 260, easing: 'linear' });
    countUp(tl, v, delay, num(v, 'mDur', DUR.value));
  });

  // progress fills / meters grow from their start
  const meters = ordered([...byRole(root, 'meter'), ...outside(shell ? byRole(shell, 'meter') : [])]);
  const meterAt = stagger(meters, 70, 420);
  meters.forEach((m, i) => {
    const o = ((m as HTMLElement).dataset.mO as Origin) || 'left';
    const fn = o === 'top' || o === 'bottom' ? 'scaleY' : 'scaleX';
    const base = baseTransform(m);
    play(tl, m, [
      { transform: `${base}${fn}(0)`, transformBox: 'fill-box', transformOrigin: ORIGIN[o] },
      { transform: `${base}${fn}(1)`, transformBox: 'fill-box', transformOrigin: ORIGIN[o] },
    ], { delay: num(m, 'mD', PHASE.marks + 80) + meterAt(m, i), duration: num(m, 'mDur', 900), easing: EASE.out });
  });

}

// ── updates: the old picture dissolves into the new one ──────────────────────────────────────

export interface Snapshot {
  ghost: Node[];
  rects: Map<string, DOMRect>;
  values: Map<string, number>;
  /** The ghost's copy of each keyed mark (hidden; shown again when the mark only changes colour). */
  copies: Map<string, HTMLElement>;
}

const keyOf = (el: HTMLElement) => `${el.dataset.m}:${el.dataset.mKey}`;

export function snapshot(root: HTMLElement): Snapshot | null {
  if (!root.firstElementChild) return null;
  const rects = new Map<string, DOMRect>();
  const values = new Map<string, number>();
  const copies = new Map<string, HTMLElement>();
  const ghost: Node[] = [];
  for (const n of [...root.childNodes]) {
    if (n instanceof Element && n.classList.contains('fd-motion-ghost')) continue;
    const c = n.cloneNode(true);
    ghost.push(c);
    if (!(n instanceof Element) || !(c instanceof Element)) continue;
    const orig = [...n.querySelectorAll<HTMLElement>('[data-m-key]')];
    const copy = [...c.querySelectorAll<HTMLElement>('[data-m-key]')];
    orig.forEach((el, k) => {
      const key = keyOf(el);
      rects.set(key, el.getBoundingClientRect());
      if (el.dataset.m === 'value') {
        const v = readNumber(el);
        if (v) values.set(key, v.value);
      }
      const twin = copy[k];
      if (twin) {
        // marks that travel are shown by their new self; hide the old copy
        twin.style.opacity = '0';
        copies.set(key, twin);
      }
    });
  }
  return { ghost, rects, values, copies };
}

/** Groups, text and HTML blocks glide without scaling (labels never squash); plain marks also resize. */
function movesOnly(el: Element): boolean {
  return (
    el.getAttribute('data-m-glide') === 'move' ||
    el instanceof SVGGElement ||
    el instanceof SVGTextElement ||
    !(el instanceof SVGElement)
  );
}

export function playUpdate(root: HTMLElement, snap: Snapshot, settings: MotionSettings, kind: 'update' | 'theme'): Timeline {
  const tl = new Timeline(settings.speed);
  // the old picture, on top, fading out
  const ghost = document.createElement('div');
  ghost.className = 'fd-motion-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.cssText = `position:absolute;left:${root.offsetLeft}px;top:${root.offsetTop}px;width:${root.offsetWidth}px;height:${root.offsetHeight}px;pointer-events:none;overflow:hidden;`;
  ghost.append(...snap.ghost);
  /*
   * Which old copies show is settled before the ghost enters the page. Marks carry an opacity transition (hover
   * dimming), so a copy laid out hidden and shown a moment later would fade back in from nothing while the ghost
   * fades out: the old picture would blink. Measuring the new marks below lays the page out, so the ghost goes in
   * only after the copies have their final opacity.
   */
  const enter = () => {
    root.append(ghost);
    // 'both': at rest the ghost is opaque; it must stay faded out until it is removed
    play(tl, ghost, [{ opacity: 1 }, { opacity: 0 }], { delay: 0, duration: DUR.crossfade, easing: EASE.exit, fill: 'both' });
    tl.cleanup(() => ghost.remove());
    tl.ticker((elapsed) => {
      if (elapsed >= DUR.crossfade * tl.speed + 20) {
        ghost.remove();
        return false;
      }
      return true;
    }, DUR.crossfade + 20);
  };

  if (kind === 'theme') {
    // every old copy dissolves: colours crossfade
    snap.copies.forEach((c) => (c.style.opacity = ''));
    enter();
    return tl;
  }

  const fresh: HTMLElement[] = [];
  const kept = new Set<string>();
  root.querySelectorAll<HTMLElement>('[data-m-key]').forEach((el) => {
    if (el.closest('.fd-motion-ghost')) return;
    const key = keyOf(el);
    kept.add(key);
    const was = snap.rects.get(key);
    if (!was) {
      fresh.push(el);
      return;
    }
    if (el.dataset.m === 'value') {
      const from = snap.values.get(key);
      if (from != null) countUp(tl, el, 0, DUR.update, from);
      return;
    }
    const now = el.getBoundingClientRect();
    const dx = was.left + was.width / 2 - (now.left + now.width / 2);
    const dy = was.top + was.height / 2 - (now.top + now.height / 2);
    const sx = now.width > 0.5 ? Math.max(0.01, was.width / now.width) : 1;
    const sy = now.height > 0.5 ? Math.max(0.01, was.height / now.height) : 1;
    const still = Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01;
    if (still) {
      // same place, maybe a new colour: let the old copy dissolve over it
      const copy = snap.copies.get(key);
      if (copy) copy.style.opacity = '';
      return;
    }
    const base = baseTransform(el);
    if (movesOnly(el)) {
      play(tl, el, [
        { transform: `translate(${dx}px,${dy}px) ${base}` },
        { transform: `translate(0px,0px) ${base}` },
      ], { delay: 0, duration: DUR.update, easing: EASE.out });
    } else {
      const fx = was.left - now.left, fy = was.top - now.top;
      play(tl, el, [
        { transform: `translate(${fx}px,${fy}px) ${base}scale(${sx},${sy})`, transformBox: 'fill-box', transformOrigin: '0 0' },
        { transform: `translate(0px,0px) ${base}scale(1,1)`, transformBox: 'fill-box', transformOrigin: '0 0' },
      ], { delay: 0, duration: DUR.update, easing: EASE.out });
    }
  });
  // keyed marks the new state no longer has (a category or series that went away) have nothing to travel to:
  // their old copy dissolves with the rest of the old picture instead of vanishing at once
  snap.copies.forEach((copy, key) => {
    if (!kept.has(key)) copy.style.opacity = '';
  });
  enter();
  // marks that are new in this state grow in quietly under the dissolving old picture (to their own opacity)

  const restingOpacity = fresh.map((el) => parseFloat(getComputedStyle(el).opacity) || 1);
  fresh.forEach((el, k) => {
    if (el.dataset.m === 'value') return;
    play(tl, el, [{ opacity: 0 }, { opacity: restingOpacity[k] }], { delay: 60, duration: DUR.update - 100, easing: EASE.out });
  });
  return tl;
}
