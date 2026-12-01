import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { renderChartLegend } from '../../../element/chart-legend-render.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { getFlowSankeyDimensions, parseJsonAttr } from '../../../utils/chart-helpers.js';
import { swatchLegendEntries } from '../../../utils/chart-legend.js';
import { fdColors, seriesColor } from '../../../utils/fusedash-visual.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import { formatChordCount } from '../../chord-flow-chart/lib/index.js';
import { normalizeChordNetworkData, type ChordNetworkInput, type ChordNetworkModel } from '../lib/index.js';
import { renderChordNetwork } from '../render/draw.js';
import { chordNetworkStyles } from './styles.js';

/** Categories past this many would crowd the legend row; the circle still colours them all. */
const MAX_LEGEND = 12;

interface NetworkView {
  empty: boolean;
  legend: Array<{ label: string; color: string }>;
}

@customElement('ui9000-chord-network-chart')
export class Ui9000ChordNetworkChart extends Ui9000ChartElement {
  static override styles = [chordNetworkStyles, chartShellStyles];

  @property({ type: Boolean, attribute: 'show-legend' })
  showLegend = true;

  @property({ type: Boolean, attribute: 'show-tooltip' })
  showTooltip = true;

  /** Overrides the name of the left half in the circle's centre. */
  @property({ type: String, attribute: 'source-label' })
  sourceLabel = '';

  /** Overrides the name of the right half in the circle's centre. */
  @property({ type: String, attribute: 'target-label' })
  targetLabel = '';

  @state()
  private _view: NetworkView = { empty: true, legend: [] };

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

  override updated(changed: PropertyValues): void {
    if (chartPropsChanged(changed)) this.scheduleDraw();
  }

  protected override onThemeChange(): void {
    this.scheduleDraw();
  }

  private scheduleDraw(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.draw());
  }

  private parseData(): ChordNetworkModel {
    return normalizeChordNetworkData(parseJsonAttr<ChordNetworkInput | null>(this.dataJson, null));
  }

  /** One colour per category: the payload's own, else the page's qualitative palette. */
  private categoryColors(model: ChordNetworkModel): Map<string, string> {
    const mode = this.themeMode();
    return this.withSeriesMode(
      () => new Map(model.categories.map((name, i) => [name, seriesColor(i, model.colors[i], mode)] as const)),
    );
  }

  private renderLegend() {
    const { legend, empty } = this._view;
    if (!this.showLegend || empty || !legend.length) return nothing;
    const theme = readThemeFromElement(this);
    return renderChartLegend(
      swatchLegendEntries(
        legend.map((entry) => entry.label),
        theme,
        (_label, index) => legend[index]?.color ?? theme.primary,
      ),
    );
  }

  private draw(): void {
    const root = this.shadowRoot?.querySelector('.chart-root') as HTMLElement | null;
    if (!root) return;

    const model = this.parseData();
    const colors = this.categoryColors(model);
    this._view = {
      empty: model.links.length === 0,
      legend: model.categories
        .slice(0, MAX_LEGEND)
        .map((name) => ({ label: name, color: colors.get(name) ?? '' })),
    };
    if (!model.links.length) {
      root.replaceChildren();
      return;
    }

    const theme = readThemeFromElement(this);
    const themeMode = this.themeMode();
    const neutral = fdColors(themeMode).gridStroke;
    const { width, height } = getFlowSankeyDimensions(root);
    const valueLabel = model.valueLabel || 'Value';

    const snap = this.motion.before(root);
    renderChordNetwork(root, {
      model,
      width,
      height,
      theme,
      themeMode,
      sourceLabel: this.sourceLabel || model.sourceLabel,
      targetLabel: this.targetLabel || model.targetLabel,
      colorFor: (category) => colors.get(category) ?? neutral,
      onHover: this.showTooltip
        ? (hover) => {
            if (hover.kind === 'link') {
              const { link } = hover;
              this.openTooltip(hover.event, {
                rows: [
                  { label: model.sourceLabel || 'Source', value: link.a.name },
                  { label: model.targetLabel || 'Target', value: link.b.name },
                  { label: valueLabel, value: formatChordCount(link.value) },
                  { label: `Share of ${link.a.name}`, value: hover.share },
                ],
              });
              return;
            }
            const { node } = hover;
            const rows = [
              { label: '', value: node.name },
              { label: valueLabel, value: formatChordCount(node.total) },
              { label: 'Connections', value: String(node.connections) },
            ];
            const measure = node.side === 'a' ? model.sourceMeasureLabel : model.targetMeasureLabel;
            const measured = node.side === 'a' ? model.hasSourceMeasure : model.hasTargetMeasure;
            if (measure && measured) rows.push({ label: measure, value: formatChordCount(node.bar) });
            if (node.side === 'a' && model.categoryLabel && node.category && !node.isOther) {
              rows.push({ label: model.categoryLabel, value: node.category });
            }
            this.openTooltip(hover.event, { rows });
          }
        : undefined,
      onLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
    });
    this.motion.after(root, snap);
  }

  override render() {
    const { empty } = this._view;
    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          ${this.renderLegend()}
          <div class="chart-root" part="chart" ?hidden=${empty}></div>
          ${empty ? html`<div class="empty" part="empty">${dsText('No data', { size: 'md' })}</div>` : nothing}
          ${this.renderShellLabelTooltip()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-chord-network-chart': Ui9000ChordNetworkChart;
  }
}

export function registerChordNetworkChart(): void {
  if (!customElements.get('ui9000-chord-network-chart')) {
    customElements.define('ui9000-chord-network-chart', Ui9000ChordNetworkChart);
  }
}

registerChordNetworkChart();
