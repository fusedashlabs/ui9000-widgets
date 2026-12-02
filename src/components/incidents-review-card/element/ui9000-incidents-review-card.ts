import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readCssVar } from '../../../context/widget-context.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import {
  captureUpdate,
  FigureHold,
  playUpdate,
  type UpdateSnapshot,
} from '../../../utils/template-motion.js';
import { normalizeIncidentsReview, type IncidentsReviewModel } from '../lib/index.js';
import { renderColumns, renderFilter } from '../render/index.js';
import { incidentsReviewStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

/**
 * Incidents review card (Optivion OPT-5, Figma 34:24312): a title, an optional
 * filter, aggregated counts by state, an optional total, and one lifecycle
 * track under the numbers. The counts are headlines and are never summed.
 */
@customElement('ui9000-incidents-review-card')
export class Ui9000IncidentsReviewCard extends Ui9000ChartElement {
  static override styles = [chartShellStyles, incidentsReviewStyles];

  /** `light` or `dark`. Empty follows `--ui9000-mode` and the host `data-theme`. */
  @property({ type: String, reflect: true })
  theme = '';

  @state()
  private _model: IncidentsReviewModel = normalizeIncidentsReview(null);

  @state()
  private _mode: 'light' | 'dark' = 'light';

  /** The total's column is sized by its own figure: it keeps that width while the figure counts. */
  private readonly _hold = new FigureHold(this, () =>
    this.renderRoot.querySelectorAll<HTMLElement>('.count.total .value'),
  );
  /** What the counts read before a data change, so they count on from there. */
  private _update: UpdateSnapshot | null = null;

  constructor() {
    super();
    this.showHeader = false;
  }

  override willUpdate(changed: PropertyValues): void {
    this.syncMode();
    if (changed.has('dataJson')) {
      if (this.hasUpdated) this._update = captureUpdate(this.shadowRoot);
      this._model = normalizeIncidentsReview(parseJsonAttr(this.dataJson, null));
    }
  }

  override updated(changed: PropertyValues): void {
    if (!changed.has('_model') || this._model.empty) return;
    this._hold.around(() => {
      this.motion.after(this.shadowRoot!);
      // a data change: counts count on from what they read, the track's segments glide to size
      playUpdate(this.shadowRoot, this._update);
      this._update = null;
    });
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
    const { filter, empty } = this._model;
    const title = this.chartTitle.trim() || this._model.title;
    if (empty) {
      return html`<div class="card"><p class="empty">${dsText('No incident data', { size: 'md' })}</p></div>`;
    }

    return html`
      <section class="card" aria-label=${title || 'Incidents'} data-m="rise" data-m-slot="0" data-m-d="0">
        <div class="surface">
          ${title || filter
            ? html`<header class="head">
                ${title
                  ? html`<h2 class="title" title=${title} data-m="rise" data-m-slot="0" data-m-d="90">${title}</h2>`
                  : nothing}
                ${filter ? renderFilter(filter) : nothing}
              </header>`
            : nothing}
          ${renderColumns(this._model)}
        </div>
      </section>
    `;
  }
}

export function registerIncidentsReviewCard(): void {
  if (!customElements.get('ui9000-incidents-review-card')) {
    customElements.define('ui9000-incidents-review-card', Ui9000IncidentsReviewCard);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-incidents-review-card': Ui9000IncidentsReviewCard;
  }
}
