import { html, nothing, svg, type PropertyValues } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import {
  captureUpdate,
  playUpdate,
  QuietOverflow,
  type UpdateSnapshot,
} from '../../../utils/template-motion.js';
import {
  formatStatusNumber,
  normalizeStatusGauge,
  type StatusGaugeModel,
} from '../lib/index.js';
import { drawStatusGauge } from '../render/draw.js';
import { statusGaugeStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

const CHECK = svg`<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.2 8.2 6.3 11.3 12.8 4.7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

let nextGradientId = 0;

/**
 * Entrance (ms): the card settles with its dial, the header reads in top to bottom, the needle swings
 * to the reading (see GAUGE_MOTION), then the metric cards rise in a wave, their figures count and
 * their bars fill. Every tag shares one stagger slot, so `data-m-d` alone sets when it starts.
 */
const ENTER = { title: 90, subtitle: 140, rule: 170, health: 210, badge: 430, cards: 560, cardStep: 70, cardSpread: 320 } as const;

@customElement('ui9000-status-gauge-widget')
export class Ui9000StatusGaugeWidget extends Ui9000ChartElement {
  static override styles = [chartShellStyles, statusGaugeStyles];

  @state()
  private _model: StatusGaugeModel = {
    title: '',
    subtitle: '',
    gauge: null,
    metrics: [],
    empty: true,
  };

  @state()
  private _columns = 2;

  private _resizeObserver?: ResizeObserver;
  private _raf = 0;
  private readonly _gradientId = `ui9000-status-gauge-${++nextGradientId}`;
  /** The metric cards rise inside a scroll box: no scrollbar flash while they travel. */
  private readonly _quiet = new QuietOverflow(this, () => this.renderRoot.querySelector<HTMLElement>('.metrics'));
  /** Before a data change: what the figures read and where the needle stood. */
  private _update: UpdateSnapshot | null = null;
  private _swingFrom: number | undefined;

  constructor() {
    super();
    this.showHeader = false;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this._resizeObserver = new ResizeObserver(() => this.scheduleLayout());
    this._resizeObserver.observe(this);
  }

  override disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    cancelAnimationFrame(this._raf);
    super.disconnectedCallback();
  }

  override willUpdate(changed: PropertyValues): void {
    if (changed.has('dataJson')) {
      if (this.hasUpdated) {
        this._update = captureUpdate(this.shadowRoot);
        this._swingFrom = this._update ? this._model.gauge?.ratio : undefined;
      }
      this._model = normalizeStatusGauge(parseJsonAttr(this.dataJson, null));
    }
  }

  override updated(): void {
    const from = this._swingFrom;
    this._swingFrom = undefined;
    this.drawGauge(from);
    playUpdate(this.shadowRoot, this._update);
    this._update = null;
  }

  override render() {
    if (this._model.empty) {
      return html`<div class="panel"><p class="empty">${dsText('No status data', { size: 'md' })}</p></div>`;
    }

    const { title, subtitle, gauge, metrics } = this._model;
    const rule = Boolean(title || subtitle);
    const cardStep = metrics.length > 1 ? Math.min(ENTER.cardStep, ENTER.cardSpread / (metrics.length - 1)) : 0;
    const cardAt = (k: number) => ENTER.cards + k * cardStep;
    return html`
      <div class="panel" data-m="rise" data-m-slot="0" data-m-d="0">
        ${title ? html`<h2 class="title" data-m="rise" data-m-slot="0" data-m-d=${ENTER.title}>${title}</h2>` : nothing}
        ${subtitle
          ? html`<p class="subtitle" data-m="rise" data-m-slot="0" data-m-d=${ENTER.subtitle}>${subtitle}</p>`
          : nothing}
        ${rule
          ? html`<div class="rule" data-m="meter" data-m-slot="0" data-m-d=${ENTER.rule} data-m-dur="620"></div>`
          : nothing}
        ${gauge
          ? html`
              <div class="health">
                <span class="health-name" data-m="rise" data-m-slot="0" data-m-d=${ENTER.health}>
                  <span class="check">${CHECK}</span>
                  ${gauge.label}
                </span>
                ${gauge.status
                  ? html`<span
                      class="badge ${gauge.level}"
                      data-m="pop"
                      data-m-slot="0"
                      data-m-d=${ENTER.badge - 320}
                    ><span class="dot"></span>${gauge.status}</span>`
                  : nothing}
              </div>
              <div class="gauge"></div>
            `
          : nothing}
        ${metrics.length
          ? html`
              <div class="metrics" data-cols=${this._columns}>
                ${metrics.map(
                  (metric, k) => html`
                    <article class="card ${metric.level}" data-m="rise" data-m-slot="0" data-m-d=${cardAt(k)}>
                      <div class="card-top">
                        <span class="card-label">${metric.label}</span>
                        ${metric.level !== 'neutral' || metric.status
                          ? html`<span class="dot"></span>`
                          : nothing}
                      </div>
                      <div
                        class="value"
                        data-m="value"
                        data-m-slot="0"
                        data-m-d=${cardAt(k) + 70}
                        data-m-key=${metric.key}
                      >
                        ${formatStatusNumber(metric.value)}${metric.unit
                          ? html`<span class="unit">${metric.unit}</span>`
                          : nothing}
                      </div>
                      <div class="range ${metric.level}">
                        <span class="range-track"></span>
                        <span
                          class="range-fill"
                          style="width:${metric.ratio * 100}%"
                          data-m="meter"
                          data-m-slot="0"
                          data-m-d=${cardAt(k) + 140}
                          data-m-key=${metric.key}
                        ></span>
                      </div>
                    </article>
                  `,
                )}
              </div>
            `
          : nothing}
      </div>
    `;
  }

  private scheduleLayout(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => {
      const next = this.clientWidth > 0 && this.clientWidth < 280 ? 1 : 2;
      if (next !== this._columns) {
        this._columns = next;
        this.requestUpdate();
        return;
      }
      this.drawGauge();
    });
  }

  private drawGauge(swingFrom?: number): void {
    const root = this.renderRoot.querySelector('.gauge');
    if (root instanceof HTMLElement && this._model.gauge) {
      drawStatusGauge(root, this._model.gauge, this._gradientId, swingFrom);
    }
    // the dial is redrawn on every layout pass: keep the entrance running on the new SVG
    if (!this._model.empty) this._quiet.around(() => this.motion.after(this.shadowRoot!));
  }
}

export function registerStatusGaugeWidget(): void {
  if (!customElements.get('ui9000-status-gauge-widget')) {
    customElements.define('ui9000-status-gauge-widget', Ui9000StatusGaugeWidget);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-status-gauge-widget': Ui9000StatusGaugeWidget;
  }
}
