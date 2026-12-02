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
import {
  formatCapitalizedWords,
  formatChordValue,
  normalizeChordFlowData,
  type ChordFlowInput,
  type ChordFlowModel,
} from '../lib/index.js';
import { renderChordFlowChart } from '../render/draw.js';
import { chordFlowStyles } from './styles.js';

/** Legend keys past this many would crowd the row; the disc still draws them all. */
const MAX_LEGEND = 12;

interface ChordFlowView {
  empty: boolean;
  sourceLabel: string;
  targetLabel: string;
  legend: Array<{ label: string; color: string }>;
}

const EMPTY_VIEW: ChordFlowView = { empty: true, sourceLabel: '', targetLabel: '', legend: [] };

@customElement('ui9000-chord-flow-chart')
export class Ui9000ChordFlowChart extends Ui9000ChartElement {
  static override styles = [chordFlowStyles, chartShellStyles];

  @property({ type: Boolean, attribute: 'show-legend' })
  showLegend = true;

  @property({ type: Boolean, attribute: 'show-tooltip' })
  showTooltip = true;

  /** Overrides the header above the left half. */
  @property({ type: String, attribute: 'source-label' })
  sourceLabel = '';

  /** Overrides the header above the right half. */
  @property({ type: String, attribute: 'target-label' })
  targetLabel = '';

  @state()
  private _view: ChordFlowView = EMPTY_VIEW;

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

  private parseData(): ChordFlowModel {
    return normalizeChordFlowData(parseJsonAttr<ChordFlowInput | null>(this.dataJson, null));
  }

  /** One colour per target: the payload's own, else the page's qualitative palette. */
  private targetColors(model: ChordFlowModel): Map<string, string> {
    const mode = this.themeMode();
    return this.withSeriesMode(
      () =>
        new Map(
          model.targets.map((name, i) => [name, seriesColor(i, model.colors[i], mode)] as const),
        ),
    );
  }

  private renderLegend() {
    if (!this.showLegend || this._view.empty || !this._view.legend.length) return nothing;
    const theme = readThemeFromElement(this);
    const { legend } = this._view;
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
    const colors = this.targetColors(model);
    const sourceLabel = this.sourceLabel || model.sourceLabel;
    const targetLabel = this.targetLabel || model.targetLabel;

    this._view = {
      empty: model.links.length === 0,
      sourceLabel,
      targetLabel,
      legend: model.targets
        .slice(0, MAX_LEGEND)
        .map((name) => ({ label: formatCapitalizedWords(name), color: colors.get(name) ?? '' })),
    };

    if (!model.links.length) {
      root.replaceChildren();
      return;
    }

    const theme = readThemeFromElement(this);
    const themeMode = this.themeMode();
    const neutral = fdColors(themeMode).gridStroke;
    const { width, height } = getFlowSankeyDimensions(root);

    const snap = this.motion.before(root);
    renderChordFlowChart(root, {
      model,
      width,
      height,
      theme,
      themeMode,
      sourceLabel,
      targetLabel,
      colorFor: (target) => colors.get(target) ?? neutral,
      onHover: this.showTooltip
        ? (hover) => {
            if (hover.kind === 'node') {
              this.openTooltip(hover.event, {
                rows: [
                  { label: '', value: hover.name },
                  { label: model.valueLabel || 'Value', value: formatChordValue(hover.value) },
                  { label: 'Share', value: hover.share },
                ],
              });
              return;
            }
            this.openTooltip(hover.event, {
              rows: [
                { label: sourceLabel || 'Source', value: formatCapitalizedWords(hover.source) },
                { label: model.valueLabel || 'Value', value: formatChordValue(hover.value) },
                { label: targetLabel || 'Target', value: formatCapitalizedWords(hover.target) },
                { label: 'Share of source', value: hover.share },
              ],
            });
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
    'ui9000-chord-flow-chart': Ui9000ChordFlowChart;
  }
}

export function registerChordFlowChart(): void {
  if (!customElements.get('ui9000-chord-flow-chart')) {
    customElements.define('ui9000-chord-flow-chart', Ui9000ChordFlowChart);
  }
}

registerChordFlowChart();
