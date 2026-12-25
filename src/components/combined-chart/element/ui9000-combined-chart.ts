import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { renderChartLegend, type ChartLegendEntry } from '../../../element/chart-legend-render.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { axisFieldLabel } from '../../../utils/axis-units.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import {
  combinedTooltip,
  normalizeCombinedData,
  type CombinedChartInput,
  type CombinedLayerType,
  type CombinedModel,
  type CombinedSeries,
} from '../lib/index.js';
import { renderCombinedChart } from '../render/draw.js';
import { combinedChartStyles } from './styles.js';

/** A switch whose attribute also turns it off: `show-bars="false"`. */
const onOff = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
  toAttribute: (value: boolean): string => (value ? '' : 'false'),
};

const LAYER_NAMES: Record<CombinedLayerType, string> = {
  area: 'Areas',
  histogram: 'Histogram',
  bar: 'Bars',
  box: 'Boxes',
  bubble: 'Bubbles',
  scatter: 'Dots',
  line: 'Lines',
};

/** Several plots over one horizontal axis. The data lists the layers; the `show-…` switches pick which ones overlap. */
@customElement('ui9000-combined-chart')
export class Ui9000CombinedChart extends Ui9000ChartElement {
  static override styles = [...combinedChartStyles, chartShellStyles];

  @property({ attribute: 'show-lines', converter: onOff })
  showLines = true;

  @property({ attribute: 'show-areas', converter: onOff })
  showAreas = true;

  @property({ attribute: 'show-bars', converter: onOff })
  showBars = true;

  @property({ attribute: 'show-boxes', converter: onOff })
  showBoxes = true;

  @property({ attribute: 'show-scatter', converter: onOff })
  showScatter = true;

  @property({ attribute: 'show-bubbles', converter: onOff })
  showBubbles = true;

  @property({ attribute: 'show-histogram', converter: onOff })
  showHistogram = true;

  /** Writes the values of lines, areas and bars on the plot, leaving out those with no room. */
  @property({ attribute: 'show-values', converter: onOff })
  showValues = false;

  @property({ attribute: 'show-grid', converter: onOff })
  showGrid = true;

  @property({ attribute: 'show-legend', converter: onOff })
  showLegend = true;

  @property({ attribute: 'show-tooltip', converter: onOff })
  showTooltip = true;

  @state()
  private _model: CombinedModel | null = null;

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
    if (!this._model || changed.has('dataJson')) this.readData();
  }

  override updated(changed: PropertyValues): void {
    if (chartPropsChanged(changed)) this.scheduleDraw();
  }

  protected override onThemeChange(): void {
    // The colours belong to the mode, so the model is read again.
    this.readData();
    this.scheduleDraw();
  }

  private readData(): void {
    const raw = parseJsonAttr<CombinedChartInput>(this.dataJson, null);
    this._model = this.withSeriesMode(() => normalizeCombinedData(raw, this.themeMode()));
  }

  private hiddenLayers(): Set<CombinedLayerType> {
    const shown: Record<CombinedLayerType, boolean> = {
      area: this.showAreas,
      histogram: this.showHistogram,
      bar: this.showBars,
      box: this.showBoxes,
      bubble: this.showBubbles,
      scatter: this.showScatter,
      line: this.showLines,
    };
    return new Set((Object.keys(shown) as CombinedLayerType[]).filter((type) => !shown[type]));
  }

  private shownSeries(): CombinedSeries[] {
    const hidden = this.hiddenLayers();
    return this._model?.series.filter((s) => !hidden.has(s.type)) ?? [];
  }

  private legendEntries(shown: CombinedSeries[]): ChartLegendEntry[] {
    const onLeft = shown.some((s) => s.axis === 'left');
    const entries = shown.map((s): ChartLegendEntry => ({
      label: s.axis === 'right' && onLeft ? `${s.label} (right axis)` : s.label,
      swatch:
        s.type === 'line' || s.type === 'area'
          ? { kind: 'line', color: s.color }
          : { kind: 'swatch', color: s.color, opacity: s.type === 'histogram' ? 0.55 : 0.85 },
    }));
    // The size is a second value, which no colour explains.
    const sizes = new Set(shown.map((s) => s.sizeField).filter(Boolean));
    return [
      ...entries,
      ...[...sizes].map((field): ChartLegendEntry => ({
        label: `Bubble size: ${axisFieldLabel(field, this._model?.axisDetails)}`,
        swatch: { kind: 'size', color: 'currentColor' },
      })),
    ];
  }

  private scheduleDraw(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.draw());
  }

  private draw(): void {
    const root = this.shadowRoot?.querySelector('.chart-root') as HTMLElement | null;
    const model = this._model;
    if (!root || !model) return;
    this.closeTooltip();
    if (!this.shownSeries().length) {
      root.replaceChildren();
      return;
    }
    const snap = this.motion.before(root);
    renderCombinedChart(root, {
      model,
      hidden: this.hiddenLayers(),
      width: root.clientWidth || 400,
      height: root.clientHeight || 300,
      theme: readThemeFromElement(this),
      themeMode: this.themeMode(),
      showGrid: this.showGrid,
      showValues: this.showValues,
      ...this.axisLabelHandlers(),
      onHover: this.showTooltip ? (hover, event) => this.openTooltip(event, combinedTooltip(model, hover)) : undefined,
      onLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
    });
    this.motion.after(root, snap);
  }

  /** Says which layers the payload lists but this horizontal axis cannot hold, instead of dropping them silently. */
  private renderSkipped(model: CombinedModel) {
    if (!model.skipped.length) return nothing;
    const names = model.skipped.map((type) => LAYER_NAMES[type]).join(', ');
    const needs = model.xKind === 'number' ? 'categories' : 'numbers';
    return html`<div class="note" part="note">${dsText(`Not shown: ${names}. The horizontal axis would need ${needs}.`, { size: 'sm' })}</div>`;
  }

  override render() {
    const model = this._model;
    const shown = this.shownSeries();
    const empty = !shown.length;
    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          ${this.showLegend && (shown.length > 1 || shown.some((s) => s.sizeField)) ? renderChartLegend(this.legendEntries(shown)) : nothing}
          ${model ? this.renderSkipped(model) : nothing}
          <div class="chart-root" part="chart" ?hidden=${empty}></div>
          ${empty
            ? html`<div class="empty" part="empty">
                ${dsText(model?.series.length ? 'Every layer is turned off' : 'No data', { size: 'md' })}
              </div>`
            : nothing}
          ${this.renderShellLabelTooltip()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-combined-chart': Ui9000CombinedChart;
  }
}

export function registerCombinedChart(): void {
  if (!customElements.get('ui9000-combined-chart')) {
    customElements.define('ui9000-combined-chart', Ui9000CombinedChart);
  }
}

registerCombinedChart();
