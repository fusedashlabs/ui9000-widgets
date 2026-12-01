import { html, nothing, svg, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readCssVar } from '../../../context/widget-context.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import {
  captureUpdate,
  dissolveIn,
  playUpdate,
  type UpdateSnapshot,
} from '../../../utils/template-motion.js';
import {
  normalizeComponentAsset,
  type ComponentAssetDelta,
  type ComponentAssetModel,
} from '../lib/index.js';
import { drawTrend } from '../render/index.js';
import { componentAssetStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

const ARROW = svg`<svg class="arrow" viewBox="0 0 7 9" fill="none" aria-hidden="true">
  <path d="M3.5 8.4V1.2M0.9 3.8 3.5 1.2l2.6 2.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"></path>
</svg>`;

const DIRECTION_TEXT: Record<ComponentAssetDelta['direction'], string> = {
  up: 'Up',
  down: 'Down',
  flat: 'No change',
};

let nextTrendId = 0;

/**
 * Entrance (ms): the card settles with its asset image, the name and id read in, the reading counts
 * up, the delta pops once it has landed, and the trend traces beside it.
 * The image is never animated on its own: Chrome keeps a downscaled image that had its own effect
 * rasterized at a different quality afterwards, so it would not settle to the static render.
 */
const ENTER = { title: 120, label: 190, value: 250, deltaLabel: 780 } as const;
/** Pops are timed from the data phase (320 ms). Every tag shares one stagger slot. */
const POP = { badge: 420 - 320, delta: 720 - 320 } as const;

/**
 * Component-asset card (Optivion OPT-4, Figma 34:23967): asset image, name and
 * id, one primary metric, an optional delta and an optional short trend. The
 * status mark shows only when the metric has a level or thresholds.
 */
@customElement('ui9000-component-asset-card')
export class Ui9000ComponentAssetCard extends Ui9000ChartElement {
  static override styles = [chartShellStyles, componentAssetStyles];

  /** `light` or `dark`. Empty follows `--ui9000-mode` and the host `data-theme`. */
  @property({ type: String, reflect: true })
  theme = '';

  @state()
  private _model: ComponentAssetModel = normalizeComponentAsset(null);

  @state()
  private _mode: 'light' | 'dark' = 'light';

  /** Set when the image fails to load, so the column collapses. */
  @state()
  private _imageFailed = false;

  private readonly _trendId = `ui9000-component-asset-${++nextTrendId}`;
  /** What the reading said before a data change, so it counts on from there. */
  private _update: UpdateSnapshot | null = null;

  constructor() {
    super();
    this.showHeader = false;
  }

  override willUpdate(changed: PropertyValues): void {
    this.syncMode();
    if (changed.has('dataJson')) {
      if (this.hasUpdated) this._update = captureUpdate(this.shadowRoot);
      this._model = normalizeComponentAsset(parseJsonAttr(this.dataJson, null));
      this._imageFailed = false;
    }
  }

  override updated(changed: PropertyValues): void {
    if (!changed.has('_model')) return;
    const root = this.renderRoot.querySelector('.trend');
    if (root instanceof HTMLElement && this._model.trend) {
      drawTrend(root, this._model.trend, this._trendId);
    }
    if (!this._model.empty) this.motion.after(this.shadowRoot!);
    // a data change: the reading counts on, the redrawn trend dissolves in
    if (this._update) {
      playUpdate(this.shadowRoot, this._update);
      dissolveIn(root instanceof HTMLElement ? root.firstElementChild : null);
      this._update = null;
    }
  }

  private syncMode(): void {
    const explicit = this.theme === 'dark' || this.theme === 'light' ? this.theme : '';
    const fromHost = this.closest('[data-theme="dark"]') ? 'dark' : '';
    const fromVar = readCssVar(this, '--ui9000-mode', 'light') === 'dark' ? 'dark' : 'light';
    const next = (explicit || fromHost || fromVar) === 'dark' ? 'dark' : 'light';
    if (this.getAttribute('data-mode') !== next) this.setAttribute('data-mode', next);
    if (this._mode !== next) this._mode = next;
  }

  private readonly onImageError = (): void => {
    this._imageFailed = true;
  };

  override render() {
    const { assetId, metric, delta, trend, empty } = this._model;
    const title = this.chartTitle.trim() || this._model.title;
    const image = this._imageFailed ? null : this._model.image;
    if (empty) {
      return html`<div class="card"><p class="empty">${dsText('No component data', { size: 'md' })}</p></div>`;
    }

    return html`
      <section class="card" aria-label=${title || assetId} data-m="rise" data-m-slot="0" data-m-d="0">
        <div class="surface ${image ? '' : 'no-asset'}">
          ${image
            ? html`<div class="asset">
                <img src=${image.src} alt=${image.alt} decoding="async" @error=${this.onImageError} />
              </div>`
            : nothing}
          <div class="main">
            ${title || assetId || metric?.status
              ? html`
                  <header class="head">
                    ${title
                      ? html`<h2 class="title" title=${title} data-m="rise" data-m-slot="0" data-m-d=${ENTER.title}>${title}</h2>`
                      : nothing}
                    ${assetId || metric?.status
                      ? html`<span class="badge" data-m="pop" data-m-slot="0" data-m-d=${POP.badge}>
                          ${metric?.status
                            ? html`<span class="status ${metric.status.level}" title=${metric.status.label}></span>
                                <span class="sr-only">Status: ${metric.status.label}</span>`
                            : nothing}
                          ${assetId ? html`<span class="badge-id">${assetId}</span>` : nothing}
                        </span>`
                      : nothing}
                  </header>
                `
              : nothing}
            ${metric
              ? html`
                  <div class="body">
                    <div class="reading">
                      ${metric.label
                        ? html`<p class="label" data-m="rise" data-m-slot="0" data-m-d=${ENTER.label}>${metric.label}</p>`
                        : nothing}
                      <p
                        class="value"
                        data-m="value"
                        data-m-slot="0"
                        data-m-d=${ENTER.value}
                        data-m-key="metric"
                      >${metric.display}</p>
                      ${delta ? this.renderDelta(delta) : nothing}
                    </div>
                    ${trend ? html`<span class="trend" aria-hidden="true"></span>` : nothing}
                  </div>
                `
              : nothing}
          </div>
        </div>
      </section>
    `;
  }

  private renderDelta(delta: ComponentAssetDelta) {
    return html`
      <p class="delta ${delta.tone} ${delta.direction}">
        <span class="delta-change" data-m="pop" data-m-slot="0" data-m-d=${POP.delta}>
          ${delta.direction === 'flat' ? nothing : ARROW}
          <span class="sr-only">${DIRECTION_TEXT[delta.direction]}</span>
          <span class="delta-value">${delta.display}</span>
        </span>
        ${delta.label
          ? html`<span class="delta-label" data-m="rise" data-m-slot="0" data-m-d=${ENTER.deltaLabel}>${delta.label}</span>`
          : nothing}
      </p>
    `;
  }
}

export function registerComponentAssetCard(): void {
  if (!customElements.get('ui9000-component-asset-card')) {
    customElements.define('ui9000-component-asset-card', Ui9000ComponentAssetCard);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-component-asset-card': Ui9000ComponentAssetCard;
  }
}
