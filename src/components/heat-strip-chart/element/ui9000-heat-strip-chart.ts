import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { getFlowSankeyDimensions, parseJsonAttr } from '../../../utils/chart-helpers.js';
import { formatFuseNumber } from '../../../utils/format-text.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import {
  heatStripInk,
  heatStripShades,
  normalizeHeatStripData,
  type HeatStripInput,
  type HeatStripModel,
  type HeatStripSort,
} from '../lib/index.js';
import { renderHeatStripChart } from '../render/draw.js';
import { heatStripStyles } from './styles.js';

/**
 * `show-*` flags arrive as the string "false" from `ui9000-chart-renderer`; a plain `type: Boolean` would read any
 * present attribute as true and the host could never turn one off.
 */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

@customElement('ui9000-heat-strip-chart')
export class Ui9000HeatStripChart extends Ui9000ChartElement {
  static override styles = [heatStripStyles, chartShellStyles];

  /** The colour key above the rows. */
  @property({ converter: flagConverter, attribute: 'show-legend' })
  showLegend = true;

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  @state()
  private _empty = false;

  private _model: HeatStripModel = normalizeHeatStripData(null);

  /** The sort and the held row, kept here so they survive a redraw (a resize or new data). */
  private _sort: HeatStripSort = 'data';
  private _pinned: string | null = null;

  private _resizeObserver?: ResizeObserver;
  private _raf = 0;

  override connectedCallback(): void {
    super.connectedCallback();
    this._resizeObserver = new ResizeObserver(() => this.scheduleDraw());
    this._resizeObserver.observe(this);
  }

  override disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    cancelAnimationFrame(this._raf);
    super.disconnectedCallback();
  }

  override willUpdate(changed: PropertyValues): void {
    if (changed.has('dataJson')) {
      this._model = normalizeHeatStripData(parseJsonAttr<HeatStripInput | null>(this.dataJson, null));
      this._empty = this._model.rows.length === 0;
    }
  }

  override updated(changed: PropertyValues): void {
    if (chartPropsChanged(changed)) this.scheduleDraw();
  }

  protected override onThemeChange(): void {
    this.requestUpdate();
    this.scheduleDraw();
  }

  private scheduleDraw(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.draw());
  }

  private draw(): void {
    const root = this.shadowRoot?.querySelector('.chart-root') as HTMLElement | null;
    if (!root) return;

    const model = this._model;
    if (this._empty) {
      root.replaceChildren();
      return;
    }

    const mode = this.themeMode();
    const { width, height } = getFlowSankeyDimensions(root);
    const snap = this.motion.before(root);
    renderHeatStripChart(root, {
      model,
      width,
      height,
      theme: readThemeFromElement(this),
      shades: heatStripShades(this.styleId(), mode),
      ink: heatStripInk(mode),
      showKey: this.showLegend,
      sort: this._sort,
      onSort: (sort) => {
        this._sort = sort;
        this.scheduleDraw();
      },
      pinned: this._pinned,
      onPin: (key) => (this._pinned = key),
      ...this.axisLabelHandlers(),
      onHover: this.showTooltip
        ? ({ row, cell, event }) =>
            this.openTooltip(event, {
              title: row.name,
              rows: [
                { label: model.labels.value, value: formatFuseNumber(cell.value) },
                { label: model.labels.count, value: formatFuseNumber(cell.count) },
              ],
            })
        : undefined,
      onLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
    });
    this.motion.after(root, snap);
  }

  override render() {
    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          <div class="chart-root" part="chart" ?hidden=${this._empty}></div>
          ${this._empty ? html`<div class="empty" part="empty">${dsText('No data', { size: 'md' })}</div>` : nothing}
          ${this.renderShellLabelTooltip()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-heat-strip-chart': Ui9000HeatStripChart;
  }
}

export function registerHeatStripChart(): void {
  if (!customElements.get('ui9000-heat-strip-chart')) {
    customElements.define('ui9000-heat-strip-chart', Ui9000HeatStripChart);
  }
}

registerHeatStripChart();
