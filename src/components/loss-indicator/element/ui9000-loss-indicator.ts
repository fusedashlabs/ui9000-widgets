import { html, nothing, svg, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { bezier } from '../../../motion/engine.js';
import { DUR, EASE, motionSettings, PHASE } from '../../../motion/tokens.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import { captureUpdate, playUpdate, type UpdateSnapshot } from '../../../utils/template-motion.js';
import { LOSS_COLORS, normalizeLossIndicator, type LossIndicatorModel } from '../lib/index.js';
import { tickCountForWidth, tickFill, tickPaint } from '../render/ticks.js';
import { lossIndicatorStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

const INFO = svg`<svg viewBox="0 0 24 24" width="25" height="25" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"></circle><circle cx="12" cy="8" r="1.15" fill="currentColor"></circle><path d="M12 11.2v6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"></path></svg>`;

const ARROW_DOWN = svg`<svg viewBox="0 0 24 24" width="31" height="31" fill="none" aria-hidden="true"><path d="M12 4.5v13" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"></path><path d="M6.2 12.8 12 18.6l5.8-5.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

const ARROW_UP = svg`<svg viewBox="0 0 24 24" width="31" height="31" fill="none" aria-hidden="true"><path d="M12 19.5v-13" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"></path><path d="M6.2 11.2 12 5.4l5.8 5.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

/**
 * Entrance (ms). The card settles with its grey scale and the pointer resting at the minimum; then
 * the pointer travels to the reading and settles, each segment lights as the pointer passes it, and
 * the figure counts up alongside. The trend arrow pops once the figure has landed.
 * Every tag shares one stagger slot, so `data-m-d` alone sets when it starts.
 */
const ENTER = {
  title: 90,
  rest: 170,
  axis: 230,
  start: 340,
  travel: 1250,
  count: 1150,
  trend: 900,
} as const;

/** The pointer "swings" around a pivot this far below it, which makes the swing a straight slide. */
const PIVOT = 200000;

/** The engine's settle curve, so each segment can light exactly as the pointer reaches it. */
const settle = bezier(0.3, 1.25, 0.5, 1);

const easeOut = bezier(0.22, 1, 0.36, 1);

/** When (0…1 of the run) an easing first reaches `fraction`. */
function reachedAt(fraction: number, ease = settle, upTo = 0.64): number {
  let lo = 0;
  let hi = upTo; // settle rises monotonically up to its soft overshoot
  for (let k = 0; k < 28; k += 1) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < fraction) lo = mid;
    else hi = mid;
  }
  return hi;
}

@customElement('ui9000-loss-indicator')
export class Ui9000LossIndicator extends Ui9000ChartElement {
  static override styles = [chartShellStyles, lossIndicatorStyles];

  @state()
  private _model: LossIndicatorModel = {
    label: '',
    value: 0,
    valueText: '',
    unit: '',
    min: 0,
    max: 0,
    ticks: [],
    bands: [],
    ratio: 0,
    level: 'critical',
    empty: true,
  };

  @state()
  private _tickCount = 53;

  private _resizeObserver?: ResizeObserver;
  private _raf = 0;
  /** Before a data change: the reading, the pointer's box and each segment's colour. */
  private _update: { snap: UpdateSnapshot | null; ratio: number; colors: string[] } | null = null;

  constructor() {
    super();
    this.showHeader = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this._resizeObserver = new ResizeObserver(() => this.scheduleTicks());
    this._resizeObserver.observe(this);
  }

  override disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    cancelAnimationFrame(this._raf);
    super.disconnectedCallback();
  }

  override willUpdate(changed: PropertyValues): void {
    if (changed.has('dataJson')) {
      if (this.hasUpdated && !this._model.empty) {
        const snap = captureUpdate(this.shadowRoot);
        this._update = snap
          ? {
              snap,
              ratio: this._model.ratio,
              colors: [...this.renderRoot.querySelectorAll('.tick')].map((t) => getComputedStyle(t).backgroundColor),
            }
          : null;
      }
      this._model = normalizeLossIndicator(parseJsonAttr(this.dataJson, null));
    }
  }

  override updated(): void {
    this.scheduleTicks();
  }

  override render() {
    if (this._model.empty) {
      return html`<div class="panel"><p class="empty">${dsText('No loss data', { size: 'md' })}</p></div>`;
    }

    const { label, valueText, trend, level, ratio, ticks, bands, value } = this._model;
    const active = bands.find((band) => value >= band.from && value <= band.to);
    const trendColor = active?.color ?? LOSS_COLORS[level];
    const paints = Array.from({ length: this._tickCount }, (_, index) =>
      tickPaint(index, this._tickCount, ratio, this._model.min, this._model.max, this._model.bands),
    );

    const count = this._tickCount;
    const tickAt = (index: number, paint: string) => {
      if (paint === 'rest' || ratio <= 0) return ENTER.rest;
      const center = (index + 0.5) / count;
      return ENTER.start + reachedAt(Math.min(1, center / ratio)) * ENTER.travel - 30;
    };

    return html`
      <article class="panel" aria-label=${label || valueText} data-m="rise" data-m-slot="0" data-m-d="0">
        <div class="title-row" data-m="rise" data-m-slot="0" data-m-d=${ENTER.title}>
          <span class="info">${INFO}</span>
          ${label ? html`<h2 class="label">${label}</h2>` : nothing}
        </div>
        <div class="value-row">
          ${trend
            ? html`
                <span
                  class="trend"
                  data-trend=${trend}
                  style="color:${trendColor}"
                  aria-label=${trend === 'down' ? 'Down' : 'Up'}
                  data-m="pop"
                  data-m-slot="0"
                  data-m-d=${ENTER.trend - PHASE.marks}
                >
                  ${trend === 'down' ? ARROW_DOWN : ARROW_UP}
                </span>
              `
            : nothing}
          <p
            class="value"
            data-m="value"
            data-m-slot="0"
            data-m-d=${ENTER.start}
            data-m-dur=${ENTER.count}
            data-m-key="reading"
          >${valueText}</p>
        </div>
        <div class="scale">
          <div class="ticks">
            ${paints.map(
              (paint, index) => html`<span
                class="tick"
                data-paint=${paint}
                style="background:${tickFill(index, this._tickCount, ratio, this._model.min, this._model.max, this._model.bands)}"
                data-m="cell"
                data-m-slot="0"
                data-m-d=${Math.round(tickAt(index, paint) - PHASE.marks)}
              ></span>`,
            )}
          </div>
          <div class="marker" style="left:${ratio * 100}%" aria-hidden="true">
            <span
              class="marker-stem"
              data-m-key="stem"
              data-m="needle"
              data-m-slot="0"
              data-m-cx="1.5"
              data-m-cy=${PIVOT}
              data-m-d=${ENTER.start - PHASE.marks}
              data-m-dur=${ENTER.travel}
            ></span>
            <span
              class="marker-head"
              data-m-key="head"
              data-m="needle"
              data-m-slot="0"
              data-m-cx="9"
              data-m-cy=${PIVOT - 38}
              data-m-d=${ENTER.start - PHASE.marks}
              data-m-dur=${ENTER.travel}
            ></span>
          </div>
        </div>
        <div class="axis" data-m="rise" data-m-slot="0" data-m-d=${ENTER.axis}>
          ${ticks.map((tick, index) => {
            const edge = index === 0 ? 'start' : index === ticks.length - 1 ? 'end' : 'mid';
            const place = edge === 'mid' ? `left:${tick.position * 100}%` : '';
            return html`<span class="axis-label" data-edge=${edge} style=${place}>${tick.label}</span>`;
          })}
        </div>
      </article>
    `;
  }

  private scheduleTicks(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => {
      const track = this.renderRoot.querySelector('.ticks');
      const width = track instanceof HTMLElement ? track.clientWidth : this.clientWidth;
      const next = tickCountForWidth(width);
      if (next !== this._tickCount) {
        this._tickCount = next;
        return;
      }
      this.playMotion();
    });
  }

  /** The ticks fit the track now: start (or carry on) the entrance. */
  private playMotion(): void {
    if (this._model.empty) return;
    // the pointer starts at the minimum: a turn around the far pivot that equals the slide to here
    const scale = this.renderRoot.querySelector('.scale');
    const travel = this._model.ratio * (scale instanceof HTMLElement ? scale.clientWidth : 0);
    const from = ((-travel / PIVOT) * 180) / Math.PI;
    this.renderRoot
      .querySelectorAll('.marker-stem, .marker-head')
      .forEach((el) => el.setAttribute('data-m-from', from.toFixed(5)));
    this.motion.after(this.shadowRoot!);
    this.playDataChange();
  }

  /**
   * A data change: the pointer glides to the new reading (the engine's update ease), each segment
   * takes its new colour as the pointer passes it, and the figure counts on from the old reading.
   */
  private playDataChange(): void {
    const update = this._update;
    this._update = null;
    if (!update) return;
    playUpdate(this.shadowRoot, update.snap);
    const ticks = [...this.renderRoot.querySelectorAll<HTMLElement>('.tick')];
    if (ticks.length !== update.colors.length) return;
    const { ratio } = this._model;
    const travel = ratio - update.ratio;
    const run = DUR.update * motionSettings().speed;
    ticks.forEach((tick, index) => {
      const before = update.colors[index]!;
      const after = getComputedStyle(tick).backgroundColor;
      if (before === after) return;
      const center = (index + 0.5) / ticks.length;
      const reached = Math.abs(travel) < 1e-6 ? 0 : Math.max(0, Math.min(1, (center - update.ratio) / travel));
      tick.animate([{ backgroundColor: before }, { backgroundColor: after }], {
        delay: reachedAt(reached, easeOut, 1) * run,
        duration: 160 * motionSettings().speed,
        easing: EASE.out,
        fill: 'backwards',
      });
    });
  }
}

export function registerLossIndicator(): void {
  if (!customElements.get('ui9000-loss-indicator')) {
    customElements.define('ui9000-loss-indicator', Ui9000LossIndicator);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-loss-indicator': Ui9000LossIndicator;
  }
}
