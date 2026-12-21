import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { getFlowSankeyDimensions, parseJsonAttr } from '../../../utils/chart-helpers.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import {
  dotStripInk,
  dotStripShades,
  formatChange,
  normalizeDotStripData,
  type DotStripInput,
  type DotStripModel,
} from '../lib/index.js';
import { renderDotStripChart } from '../render/draw.js';
import { dotStripStyles } from './styles.js';

/**
 * `show-*` flags arrive as the string "false" from `ui9000-chart-renderer`; a plain `type: Boolean` would read any
 * present attribute as true and the host could never turn one off.
 */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

@customElement('ui9000-dot-strip-chart')
export class Ui9000DotStripChart extends Ui9000ChartElement {
  static override styles = [dotStripStyles, chartShellStyles];

  /** The colour key at the top right (from 300px). */
  @property({ converter: flagConverter, attribute: 'show-legend' })
  showLegend = true;

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  @state()
  private _empty = false;

  /** Parsed before each render, so the header knows on its first paint whether it holds the key. */
  private _model: DotStripModel = normalizeDotStripData(null);

  /** The pinned category, kept here so it survives a redraw (a resize, new data, or the chip wrapping). */
  private _pinned: string | null = null;
  private _pinnedSquare: string | null = null;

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
      this._model = this.parseData();
      this._empty = this._model.periods.length === 0;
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

  private parseData(): DotStripModel {
    return normalizeDotStripData(parseJsonAttr<DotStripInput | null>(this.dataJson, null));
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
    renderDotStripChart(root, {
      model,
      width,
      height,
      theme: readThemeFromElement(this),
      shades: dotStripShades(this.styleId(), mode),
      ink: dotStripInk(mode),
      pinned: this._pinned,
      pinnedSquare: this._pinnedSquare,
      onPin: (category, relayout, square) => {
        this._pinned = category;
        this._pinnedSquare = square;
        if (relayout) this.scheduleDraw();
      },
      showKey: this.showLegend,
      ...this.axisLabelHandlers(),
      summaryHost: this.shadowRoot?.querySelector<HTMLElement>('.ds-summary-header') ?? undefined,
      onHover: this.showTooltip
        ? ({ cell, period, event }) =>
            this.openTooltip(event, {
              title: cell.category,
              rows: [{ label: model.labels.change, value: `${formatChange(cell.value)} in ${period.label}` }],
            })
        : undefined,
      onLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
    });
    this.motion.after(root, snap);
  }

  /** The summary line goes in the header, under the title; the renderer writes it there. */
  private renderSummarySlot() {
    if (this._empty || !this.headerTitle()) return nothing;
    return html`<div class="ds-summary ds-summary-header"></div>`;
  }

  override render() {
    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle(), { aside: this.renderSummarySlot() })}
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
    'ui9000-dot-strip-chart': Ui9000DotStripChart;
  }
}

export function registerDotStripChart(): void {
  if (!customElements.get('ui9000-dot-strip-chart')) {
    customElements.define('ui9000-dot-strip-chart', Ui9000DotStripChart);
  }
}

registerDotStripChart();
