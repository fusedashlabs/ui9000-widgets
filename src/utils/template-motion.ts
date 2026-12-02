/**
 * Helpers for template-rendered widgets (KPI, gauge, cards) whose entrance runs through the shared
 * motion engine. They only keep the layout still while the entrance plays; the settled frame is
 * always the static render.
 */
/* global DocumentOrShadowRoot, CSSTransition, CSSAnimation */
import type { ReactiveController, ReactiveControllerHost } from 'lit';

import { entrancePending, MOTION_REPLAY_EVENT } from '../motion/controller.js';
import { bezier, readNumber } from '../motion/engine.js';
import { DUR, EASE, motionSettings } from '../motion/tokens.js';

const easeOut = bezier(0.22, 1, 0.36, 1);

/**
 * A count-up starts at 0, so a figure is narrower while it counts. Where a figure's own width sizes
 * a track (a `max-content` grid column, a flex row with neighbours), that would nudge the layout
 * mid-count. `FigureHold.around` pins each figure at its final width, runs `start` (which plays the
 * entrance and swaps the text for the counter), then lets go once each figure is back on its real
 * text — or straight away when nothing counts (motion off, no number in the text). Replay pins them
 * again (this listener runs before the chart's own, so the text is still the real one).
 */
export class FigureHold implements ReactiveController {
  private held: Array<{ el: HTMLElement; text: string | null; width: number }> = [];
  private gen = 0;

  constructor(
    host: ReactiveControllerHost,
    private readonly figures: () => Iterable<HTMLElement>,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener(MOTION_REPLAY_EVENT, this.onReplay);
  }

  hostDisconnected(): void {
    window.removeEventListener(MOTION_REPLAY_EVENT, this.onReplay);
    this.gen++;
    for (const h of this.held) h.el.style.removeProperty('min-width');
  }

  around(start: () => void): void {
    this.held = [...this.figures()].map((el) => {
      el.style.removeProperty('min-width');
      return { el, text: el.textContent, width: el.getBoundingClientRect().width };
    });
    this.pin();
    start();
    this.watch();
  }

  private pin(): void {
    for (const h of this.held) if (h.width > 0 && h.el.isConnected) h.el.style.minWidth = `${h.width}px`;
  }

  private watch(): void {
    const gen = ++this.gen;
    const release = () => {
      if (gen !== this.gen) return;
      let waiting = false;
      for (const h of this.held) {
        if (!h.el.style.minWidth) continue;
        if (!h.el.isConnected || h.el.textContent === h.text) h.el.style.removeProperty('min-width');
        else waiting = true;
      }
      if (waiting) requestAnimationFrame(release);
    };
    requestAnimationFrame(release);
  }

  private onReplay = (): void => {
    if (!this.held.length) return;
    this.pin();
    this.watch();
  };
}

/**
 * Blocks rise into place from a few px below. Inside an `overflow: auto` box that does not really
 * scroll, that travel briefly makes it scrollable and flashes a scrollbar (reflowing the content on
 * classic scrollbars). While the entrance plays, such a box clips instead — with a margin wide enough
 * for the travel — and `contain: paint` keeps the formatting context `auto` gave it. Boxes whose
 * content really scrolls are left alone. Everything is restored when the last effect ends.
 */
export class QuietOverflow implements ReactiveController {
  private gen = 0;
  private holding = false;
  private scrolls = false;

  constructor(
    host: ReactiveControllerHost,
    private readonly box: () => HTMLElement | null,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    window.addEventListener(MOTION_REPLAY_EVENT, this.onReplay);
  }

  hostDisconnected(): void {
    window.removeEventListener(MOTION_REPLAY_EVENT, this.onReplay);
    this.release();
  }

  /** Build (or continue) the entrance inside `start`. */
  around(start: () => void): void {
    const el = this.box();
    // measure the settled layout, never one already shifted by the running entrance
    if (el && !this.holding) {
      this.scrolls = el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
    }
    start();
    this.hold();
  }

  private hold(): void {
    const el = this.box();
    // motion off (or no Web Animations): nothing plays, so there is nothing to hold for
    if (!el || this.scrolls || !motionSettings().enabled) return;
    const running = el.getAnimations({ subtree: true });
    if (!running.length) {
      if (this.holding) this.release();
      return;
    }
    const gen = ++this.gen;
    this.holding = true;
    el.style.overflow = 'clip';
    el.style.setProperty('overflow-clip-margin', '14px');
    el.style.contain = 'paint';
    void Promise.allSettled(running.map((a) => a.finished)).then(() => {
      if (gen === this.gen) this.release();
    });
  }

  private release(): void {
    this.gen++;
    this.holding = false;
    const el = this.box();
    if (!el) return;
    el.style.removeProperty('overflow');
    el.style.removeProperty('overflow-clip-margin');
    el.style.removeProperty('contain');
  }

  // the chart's controller rebuilds the entrance in its own (earlier) listener: hold once that has run
  private onReplay = (): void => queueMicrotask(() => this.hold());
}

// ── data updates ────────────────────────────────────────────────────────────────────────────

/**
 * Data changes on template widgets. The engine's update path clones the old picture into a ghost,
 * which suits a drawn SVG root but not Lit content that updates in place. Here the DOM stays live:
 * figures tagged `data-m="value"` + `data-m-key` count from what they read to their new text, and any
 * other keyed element (meters, segments, pointers) glides from its old box to its new one. Nothing
 * rebuilds from zero, and nothing plays while an entrance is still running (that carries on itself).
 */
export interface UpdateSnapshot {
  values: Map<string, { value: number; shape: string }>;
  boxes: Map<string, DOMRect>;
}

/** The text around a figure ("$#K", "#%"): counting only makes sense when it stays the same. */
function shapeOf(raw: string): string {
  return raw.replace(/-?\d{1,3}(?:,\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?/, '#').trim();
}

const keyOf = (el: HTMLElement) => `${el.dataset.m}:${el.dataset.mKey}`;

/** True while engine effects (entrance, update) are playing in `root`; hover transitions don't count. */
export function motionBusy(root: DocumentOrShadowRoot): boolean {
  if (typeof root.getAnimations !== 'function') return false;
  return root

    .getAnimations()
    .some((a) => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation) && a.playState !== 'finished');
}

/** Call before the new data is committed (willUpdate). Null when nothing should animate. */
export function captureUpdate(root: ShadowRoot | null): UpdateSnapshot | null {
  if (!root || !motionSettings().enabled || motionBusy(root) || entrancePending(root.host)) return null;
  const values = new Map<string, { value: number; shape: string }>();
  const boxes = new Map<string, DOMRect>();
  root.querySelectorAll<HTMLElement>('[data-m-key]').forEach((el) => {
    if (el.dataset.m === 'value') {
      const n = readNumber(el);
      if (n) values.set(keyOf(el), { value: n.value, shape: shapeOf(n.raw) });
    } else {
      boxes.set(keyOf(el), el.getBoundingClientRect());
    }
  });
  return values.size || boxes.size ? { values, boxes } : null;
}

const counting = new WeakMap<Element, number>();

/**
 * Count a figure from `from` to the number it now reads, landing on its real text. When the text
 * around the number changed (1.34K → 935.2, a new unit) the numbers are not comparable: the new
 * figure just dissolves in instead.
 */
export function countFrom(el: Element, from: number, duration: number = DUR.update, shape?: string): void {
  const nt = readNumber(el);
  if (!nt || nt.value === from) return;
  if (shape != null && shape !== shapeOf(nt.raw)) {
    el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: DUR.crossfade * motionSettings().speed, easing: EASE.out });
    return;
  }
  const ms = duration * motionSettings().speed;
  const token = (counting.get(el) ?? 0) + 1;
  counting.set(el, token);
  const t0 = performance.now();
  nt.node.nodeValue = nt.format(from);
  const tick = (now: number) => {
    if (counting.get(el) !== token || !nt.node.isConnected) return;
    const p = (now - t0) / ms;
    if (p >= 1) {
      nt.node.nodeValue = nt.raw;
      return;
    }
    nt.node.nodeValue = nt.format(from + (nt.value - from) * easeOut(p));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Call after the commit (updated): figures recount, keyed boxes glide from where they were. */
export function playUpdate(root: ShadowRoot | null, snap: UpdateSnapshot | null): void {
  if (!root || !snap) return;
  const speed = motionSettings().speed;
  root.querySelectorAll<HTMLElement>('[data-m-key]').forEach((el) => {
    const key = keyOf(el);
    if (el.dataset.m === 'value') {
      const from = snap.values.get(key);
      if (from) countFrom(el, from.value, DUR.update, from.shape);
      return;
    }
    const was = snap.boxes.get(key);
    if (!was) return;
    const now = el.getBoundingClientRect();
    const sx = now.width > 0.5 ? was.width / now.width : 1;
    const sy = now.height > 0.5 ? was.height / now.height : 1;
    const dx = was.left - now.left;
    const dy = was.top - now.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) return;
    el.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, transformOrigin: '0 0' },
        { transform: 'translate(0px, 0px) scale(1, 1)', transformOrigin: '0 0' },
      ],
      { duration: DUR.update * speed, easing: EASE.out },
    );
  });
}

/** A redrawn mini chart (sparkline, trend) dissolves in over the old one's place. */
export function dissolveIn(el: Element | null): void {
  if (!el || !motionSettings().enabled) return;
  el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR.crossfade * 1.6 * motionSettings().speed, easing: EASE.out });
}
