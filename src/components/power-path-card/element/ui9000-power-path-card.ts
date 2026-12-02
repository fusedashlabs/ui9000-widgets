import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readCssVar } from '../../../context/widget-context.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import {
  captureUpdate,
  dissolveIn,
  FigureHold,
  playUpdate,
  QuietOverflow,
  type UpdateSnapshot,
} from '../../../utils/template-motion.js';
import { normalizePowerPath, type PowerPathMetric, type PowerPathModel } from '../lib/index.js';
import { drawHealthLine } from '../render/index.js';
import { ALERT_ICON, ANTENNA_ICON, BOLT_ICON } from './icons.js';
import { powerPathStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

let nextGradientId = 0;

/**
 * Entrance (ms): the card settles, the title reads in and the asset badge pops; the health block
 * rises with its line tracing in and its score counting up; the fault banner follows, then the
 * parameter rows rise one by one, each figure counting and each status chip popping in turn.
 * Every tag shares one stagger slot, so `data-m-d` alone sets when it starts.
 */
const ENTER = { title: 90, badge: 380, health: 170, score: 260, fault: 300, rows: 380, rowStep: 50, rowSpread: 300 } as const;
const DATA_PHASE = 320;

/**
 * Power-path card (Optivion OPT-3, Figma 34:23675): title and asset badge,
 * an existing health score with a compact line, a fault banner only while a
 * fault is active, and one row per monitored parameter.
 */
@customElement('ui9000-power-path-card')
export class Ui9000PowerPathCard extends Ui9000ChartElement {
  static override styles = [chartShellStyles, powerPathStyles];

  /** `light` or `dark`. Empty follows `--ui9000-mode` and the host `data-theme`. */
  @property({ type: String, reflect: true })
  theme = '';

  @state()
  private _model: PowerPathModel = normalizePowerPath(null);

  @state()
  private _mode: 'light' | 'dark' = 'light';

  private readonly _gradientId = `ui9000-power-path-${++nextGradientId}`;
  /** The rows rise inside a scroll box: no scrollbar flash while they travel. */
  private readonly _quiet = new QuietOverflow(this, () => this.renderRoot.querySelector<HTMLElement>('.rows'));
  /** The score and the value column are sized by their figures: they keep that width while counting. */
  private readonly _hold = new FigureHold(this, () =>
    this.renderRoot.querySelectorAll<HTMLElement>('.score, .row .value'),
  );
  /** What the figures read before a data change, so they count on from there. */
  private _update: UpdateSnapshot | null = null;

  constructor() {
    super();
    this.showHeader = false;
  }

  override willUpdate(changed: PropertyValues): void {
    this.syncMode();
    if (changed.has('dataJson')) {
      if (this.hasUpdated) this._update = captureUpdate(this.shadowRoot);
      this._model = normalizePowerPath(parseJsonAttr(this.dataJson, null));
    }
  }

  override updated(changed: PropertyValues): void {
    if (!changed.has('_model')) return;
    const root = this.renderRoot.querySelector('.spark');
    if (root instanceof HTMLElement && this._model.health) {
      drawHealthLine(root, this._model.health.points, this._gradientId);
    }
    if (this._model.empty) return;
    this._hold.around(() => {
      this._quiet.around(() => this.motion.after(this.shadowRoot!));
      // a data change: figures count on from what they read, the redrawn line dissolves in
      if (this._update) {
        playUpdate(this.shadowRoot, this._update);
        dissolveIn(root instanceof HTMLElement ? root.firstElementChild : null);
        this._update = null;
      }
    });
  }

  private rowAt(index: number): number {
    const n = this._model.metrics.length;
    const step = n > 1 ? Math.min(ENTER.rowStep, ENTER.rowSpread / (n - 1)) : 0;
    return ENTER.rows + index * step;
  }

  private syncMode(): void {
    const explicit = this.theme === 'dark' || this.theme === 'light' ? this.theme : '';
    const fromHost = this.closest('[data-theme="dark"]') ? 'dark' : '';
    const fromVar = readCssVar(this, '--ui9000-mode', 'light') === 'dark' ? 'dark' : 'light';
    const next = (explicit || fromHost || fromVar) === 'dark' ? 'dark' : 'light';
    if (this.getAttribute('data-mode') !== next) this.setAttribute('data-mode', next);
    if (this._mode !== next) this._mode = next;
  }

  override render() {
    const { badge, health, fault, metrics, empty } = this._model;
    const title = this.chartTitle.trim() || this._model.title;
    if (empty) {
      return html`<div class="card" data-mode=${this._mode}><p class="empty">${dsText('No power path data', { size: 'md' })}</p></div>`;
    }

    return html`
      <section class="card" data-mode=${this._mode} aria-label=${title || nothing} data-m="rise" data-m-slot="0" data-m-d="0">
        ${title || badge
          ? html`
              <header class="head">
                ${title ? html`<h2 class="title" data-m="rise" data-m-slot="0" data-m-d=${ENTER.title}>${title}</h2>` : nothing}
                ${badge
                  ? html`<span class="badge" data-m="pop" data-m-slot="0" data-m-d=${ENTER.badge - DATA_PHASE}
                      >${ANTENNA_ICON}<span>${badge}</span></span
                    >`
                  : nothing}
              </header>
            `
          : nothing}
        ${health
          ? html`
              <div class="health ${health.level}" data-m="rise" data-m-slot="0" data-m-d=${ENTER.health}>
                <span class="health-label">${BOLT_ICON}<span>${health.label}</span></span>
                ${health.points.length >= 2 ? html`<span class="spark"></span>` : nothing}
                <span class="score" data-m="value" data-m-slot="0" data-m-d=${ENTER.score} data-m-key="health"
                  >${health.display}</span
                >
              </div>
            `
          : nothing}
        ${fault
          ? html`
              <div class="fault ${fault.level}" role="status" title=${fault.text} data-m="rise" data-m-slot="0" data-m-d=${ENTER.fault}>
                ${ALERT_ICON}<span class="fault-text">${fault.text}</span>
              </div>
            `
          : nothing}
        ${metrics.length
          ? html`<ul class="rows">${metrics.map((metric, i) => this.renderRow(metric, i))}</ul>`
          : nothing}
      </section>
    `;
  }

  private renderRow(metric: PowerPathMetric, index: number) {
    const at = this.rowAt(index);
    return html`
      <li class="row" data-m="row" data-m-slot="0" data-m-d=${at}>
        <span class="label" title=${metric.label}>${metric.label}</span>
        <span class="value" data-m="value" data-m-slot="0" data-m-d=${at + 60} data-m-key=${metric.label}
          >${metric.display}</span
        >
        ${metric.status
          ? html`<span
              class="status ${metric.status.level}"
              data-m="pop"
              data-m-slot="0"
              data-m-d=${at + 300 - DATA_PHASE}
            ><span class="dot"></span>${metric.status.label}</span>`
          : html`<span class="status"></span>`}
      </li>
    `;
  }
}

export function registerPowerPathCard(): void {
  if (!customElements.get('ui9000-power-path-card')) {
    customElements.define('ui9000-power-path-card', Ui9000PowerPathCard);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-power-path-card': Ui9000PowerPathCard;
  }
}
