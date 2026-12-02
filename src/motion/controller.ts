/**
 * Per-chart motion state. Decides *why* a draw happened and what that deserves:
 * - enter   first draw (or Replay) → the full entrance, held until the chart scrolls into view
 * - update  data / options changed → the old picture dissolves, keyed marks travel, figures recount
 * - theme   light ↔ dark → a soft crossfade
 * - none    resize, hover-driven redraws → instant, never replays
 * A redraw that lands while the entrance is still playing (early resizes) continues it seamlessly.
 */
/* global ParentNode */
import { buildEnter, playUpdate, snapshot, type Snapshot, Timeline } from './engine.js';
import { motionSettings } from './tokens.js';

type Reason = 'enter' | 'update' | 'theme' | 'none';

/** Fired on `window` to replay every visible chart's entrance (Storybook "Replay"). */
export const MOTION_REPLAY_EVENT = 'fd-motion-replay';

export class ChartMotion {
  private reason: Reason = 'enter';
  private visible = false;
  private io: IntersectionObserver | null = null;
  /** The entrance (held in `waiting` until the chart is visible) and the current update, kept apart:
   *  a redraw during an update must never be mistaken for an unfinished entrance. */
  private tl: Timeline | null = null;
  private upd: Timeline | null = null;
  private waiting: Timeline | null = null;
  private lastMarks: ParentNode | null = null;
  /** What the running update blends from, so a redraw in the middle of it can carry it on. */
  private updSnap: Snapshot | null = null;
  private updKind: 'update' | 'theme' = 'update';

  constructor(private readonly host: HTMLElement) {}

  connect(): void {
    this.reason = 'enter';
    if (typeof IntersectionObserver !== 'undefined') {
      this.io = new IntersectionObserver(
        (entries) => {
          this.visible = entries.some((e) => e.isIntersecting);
          if (this.visible && this.waiting) {
            const tl = this.waiting;
            this.waiting = null;
            tl.start();
          }
        },
        { threshold: 0.2 },
      );
      this.io.observe(this.host);
    } else {
      this.visible = true;
    }
    window.addEventListener(MOTION_REPLAY_EVENT, this.onReplay);
  }

  disconnect(): void {
    this.io?.disconnect();
    this.io = null;
    window.removeEventListener(MOTION_REPLAY_EVENT, this.onReplay);
    this.cancel();
  }

  /** Public data/options changed (called from the element's update). */
  dataChanged(): void {
    if (this.reason === 'none') this.reason = 'update';
  }

  themeChanged(): void {
    if (this.reason === 'none') this.reason = 'theme';
  }

  /**
   * Make the next draw the full entrance again instead of an update (or a resize). New data never replays the
   * entrance by itself; a host asks for it (the docs site does, the first time a preset is picked).
   */
  replayEntrance(): void {
    this.cancel();
    this.reason = 'enter';
  }

  /** Call right before the chart redraws `marks`. Returns what `after` needs. */
  before(marks: HTMLElement): Snapshot | null {
    if ((this.reason === 'update' || this.reason === 'theme') && this.entranceFinished() && motionSettings().enabled) {
      return snapshot(marks);
    }
    return null;
  }

  /** Call right after the chart drew into `marks`. `shell` holds the card chrome (usually the shadow root). */
  after(marks: HTMLElement | ParentNode, snap: Snapshot | null = null, shell: ParentNode | null = this.host.shadowRoot): void {
    const settings = motionSettings();
    const reason = this.reason;
    this.reason = 'none';
    this.lastMarks = marks;
    if (!settings.enabled) {
      this.cancel();
      return;
    }
    // a redraw in the middle of the entrance: rebuild it on the new DOM and carry on from here
    if (!this.entranceFinished()) {
      this.restartEntrance(marks, shell, true);
      return;
    }
    if (reason === 'enter') {
      this.restartEntrance(marks, shell, false);
      return;
    }
    // A plain redraw while an update is still playing (the plot resizes as a legend comes or goes) replaced the
    // DOM the update ran on, ghost included. Blend from the same snapshot again over the new DOM and carry on
    // from where it was, instead of cutting the dissolve short.
    if (reason === 'none' && this.upd && !this.upd.done && this.updSnap && marks instanceof HTMLElement) {
      const offset = this.upd.elapsed();
      this.upd.cancel();
      this.upd = playUpdate(marks, this.updSnap, settings, this.updKind);
      this.upd.start(offset);
      return;
    }
    this.upd?.cancel();
    this.upd = null;
    this.updSnap = null;
    if (snap && marks instanceof HTMLElement && (reason === 'update' || reason === 'theme')) {
      this.updSnap = snap;
      this.updKind = reason;
      this.upd = playUpdate(marks, snap, settings, reason);
      this.upd.start();
    }
  }

  private entranceFinished(): boolean {
    if (this.waiting) return false;
    return !this.tl || this.tl.done;
  }

  private restartEntrance(marks: ParentNode, shell: ParentNode | null, carryOn: boolean): void {
    const settings = motionSettings();
    // carry on from where a running entrance was (a held one has not started: offset 0)
    const offset = carryOn && this.tl?.started ? this.tl.elapsed() : 0;
    this.cancel();
    const tl = buildEnter({ shell, marks }, settings);
    this.tl = tl;
    if (this.visible) tl.start(offset);
    else this.waiting = tl;
  }

  private cancel(): void {
    this.waiting?.cancel();
    this.waiting = null;
    this.tl?.cancel();
    this.tl = null;
    this.upd?.cancel();
    this.upd = null;
    this.updSnap = null;
  }


  private onReplay = (): void => {
    if (!this.lastMarks || !this.host.isConnected) return;
    this.cancel();
    if (!motionSettings().enabled) return;
    this.restartEntrance(this.lastMarks, this.host.shadowRoot, false);
  };
}
