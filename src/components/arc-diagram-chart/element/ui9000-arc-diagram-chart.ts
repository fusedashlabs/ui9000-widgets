import { darkTheme, lightTheme } from '@fuselab-creative/design-system';
import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { renderChartLegend } from '../../../element/chart-legend-render.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { getFlowSankeyDimensions, parseJsonAttr } from '../../../utils/chart-helpers.js';
import { swatchLegendEntries } from '../../../utils/chart-legend.js';
import { formatFuseNumber } from '../../../utils/format-text.js';
import { fdColors, seriesColor } from '../../../utils/fusedash-visual.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import {
  normalizeArcDiagramData,
  type ArcDiagramInput,
  type ArcDiagramModel,
  type ArcDiagramView,
} from '../lib/index.js';
import { renderArcDiagram, type ArcDiagramFocus, type ArcDiagramReadout } from '../render/draw.js';
import { arcDiagramStyles } from './styles.js';

/**
 * `show-*` flags arrive as the string "false" from `ui9000-chart-renderer`; a plain `type: Boolean` would read any
 * present attribute as true and the host could never turn one off.
 */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

/** Groups past this many would crowd the legend row; the arcs still colour them all. */
const MAX_LEGEND = 12;
/** The span filter needs this much width beside the view switch. */
const SPAN_FILTER_MIN_WIDTH = 520;

const VIEWS: ArcDiagramView[] = ['horizontal', 'vertical'];

interface ArcView {
  empty: boolean;
  legend: Array<{ label: string; color: string }>;
  /** Widest span any link has: the span filter's end. */
  maxSpan: number;
  wide: boolean;
}

@customElement('ui9000-arc-diagram-chart')
export class Ui9000ArcDiagramChart extends Ui9000ChartElement {
  static override styles = [arcDiagramStyles, chartShellStyles];

  @property({ converter: flagConverter, attribute: 'show-legend' })
  showLegend = true;

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  /** Arcs above a horizontal line, or right of a vertical one. The switch in the card sets it too. */
  @property({ type: String, reflect: true })
  view: ArcDiagramView = 'horizontal';

  /** The line under the header: what is in focus, the span filter and the view switch. */
  @property({ converter: flagConverter, attribute: 'show-controls' })
  showControls = true;

  @state()
  private _view: ArcView = { empty: true, legend: [], maxSpan: 1, wide: false };

  /** Only arcs that skip at least this many nodes (0: all). */
  @state()
  private _minSpan = 0;

  @state()
  private _readout: ArcDiagramReadout | null = null;

  private _resizeObserver?: ResizeObserver;
  private _raf = 0;
  /** A bar, group or arc held by a click: kept through a redraw (the span filter, a view switch, a resize). */
  private _held: ArcDiagramFocus = null;
  /** The view the arcs were last drawn in: a new one draws them in again, as on the first paint. */
  private _drawnView: ArcDiagramView | null = null;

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

  override firstUpdated(): void {
    // the legend and the toolbar arrive after the first draw and take height from the plot: redraw to fit
    const root = this.shadowRoot?.querySelector('.chart-root');
    if (root) this._resizeObserver?.observe(root);
  }

  override updated(changed: PropertyValues): void {
    // new data: the indexes of a held node or arc point elsewhere now
    if (changed.has('dataJson')) this._held = null;
    // the span filter redraws at once: a drag must not dissolve the picture at every step
    if (chartPropsChanged(changed) || changed.has('_minSpan')) this.scheduleDraw();
  }

  protected override onThemeChange(): void {
    this.scheduleDraw();
  }

  private scheduleDraw(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.draw());
  }

  private parseData(): ArcDiagramModel {
    return normalizeArcDiagramData(parseJsonAttr<ArcDiagramInput | null>(this.dataJson, null));
  }

  private currentView(): ArcDiagramView {
    return this.view === 'vertical' ? 'vertical' : 'horizontal';
  }

  /** One colour per group: the payload's own, else the page's qualitative palette. */
  private groupColors(model: ArcDiagramModel): Map<string, string> {
    const mode = this.themeMode();
    return this.withSeriesMode(
      () => new Map(model.groups.map((name, i) => [name, seriesColor(i, model.colors[i], mode)] as const)),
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
    const colors = this.groupColors(model);
    const maxSpan = Math.max(1, ...model.links.map((l) => l.span));
    if (this._minSpan > maxSpan) this._minSpan = 0;
    const { width, height } = getFlowSankeyDimensions(root);
    this._view = {
      empty: model.links.length === 0,
      legend: model.groups.slice(0, MAX_LEGEND).map((name) => ({ label: name, color: colors.get(name) ?? '' })),
      maxSpan,
      wide: width >= SPAN_FILTER_MIN_WIDTH,
    };
    if (!model.links.length) {
      root.replaceChildren();
      this._readout = null;
      this._drawnView = null;
      return;
    }

    const theme = readThemeFromElement(this);
    const themeMode = this.themeMode();
    // a node without a group: the palette's first colour when nothing has one, else neutral beside the groups
    const ungrouped = model.groups.length ? fdColors(themeMode).gridStroke : this.withSeriesMode(() => seriesColor(0, model.colors[0], themeMode));
    const nodeLabel = model.nodeLabel ? model.nodeLabel.toLowerCase() : 'nodes';
    const valueLabel = model.weighted && model.valueLabel ? model.valueLabel : 'Links';
    const groupLabel = model.groupLabel || 'Group';

    const view = this.currentView();
    const snap = this.motion.before(root);
    const chart = renderArcDiagram(root, {
      model,
      width,
      height,
      view,
      minSpan: this._minSpan,
      theme,
      themeMode,
      colorFor: (group) => colors.get(group) ?? ungrouped,
      warnColor: (themeMode === 'dark' ? darkTheme : lightTheme).colors.ux.warning,
      onHover: this.showTooltip
        ? (hover) => {
            if (hover.kind === 'link') {
              const { link, from, to } = hover;
              const rows = [{ label: valueLabel, value: formatFuseNumber(link.weight) }];
              if (from.group || to.group) {
                rows.push({ label: groupLabel, value: from.group === to.group ? from.group : `${from.group} → ${to.group}` });
              }
              rows.push({ label: 'Span', value: `${link.span} ${nodeLabel} apart` });
              if (link.upward) rows.push({ label: 'Direction', value: 'Up the stack' });
              this.openTooltip(hover.event, { title: `${from.name} → ${to.name}`, rows });
              return;
            }
            const { node } = hover;
            const rows = node.group ? [{ label: groupLabel, value: node.group }] : [];
            rows.push({ label: 'Out', value: formatFuseNumber(node.out) }, { label: 'In', value: formatFuseNumber(node.in) });
            this.openTooltip(hover.event, { title: node.name, rows });
          }
        : undefined,
      onLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
      onFocus: (readout) => {
        this._readout = readout;
      },
      held: this._held,
      onHold: (held) => {
        this._held = held;
      },
    });
    this.motion.after(root, snap);
    if (this._drawnView && this._drawnView !== view) chart?.drawIn();
    this._drawnView = view;
  }

  private setView(view: ArcDiagramView): void {
    if (view === this.currentView()) return;
    this.view = view;
    this.dispatchEvent(new CustomEvent('ui9000-view-change', { detail: { view }, bubbles: true, composed: true }));
  }

  private onViewKey(event: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const next = VIEWS[(VIEWS.indexOf(this.currentView()) + 1) % VIEWS.length]!;
    this.setView(next);
    this.updateComplete.then(() =>
      (this.shadowRoot?.querySelector(`.arc-segment button[data-view='${next}']`) as HTMLElement | null)?.focus(),
    );
  }

  private renderToolbar() {
    if (!this.showControls || this._view.empty) return nothing;
    const { maxSpan, wide } = this._view;
    const current = this.currentView();
    const readout = this._readout
      ? this._readout.map((part) => (part.strong ? html`<b>${part.text}</b>` : part.text))
      : 'Hover an arc, a bar or a group; click to hold it';
    return html`
      <div class="arc-toolbar" part="toolbar">
        <span class="arc-readout" aria-live="polite">${readout}</span>
        <div class="arc-controls">
          ${wide
            ? html`<label class="arc-span">
                <span>Span ≥ ${this._minSpan}</span>
                <input
                  type="range"
                  min="0"
                  max=${maxSpan}
                  .value=${String(this._minSpan)}
                  aria-label="Only arcs that skip at least this many"
                  @input=${(e: Event) => {
                    this._minSpan = Number((e.target as HTMLInputElement).value);
                  }}
                />
              </label>`
            : nothing}
          <div class="arc-segment" role="radiogroup" aria-label="View" @keydown=${this.onViewKey}>
            ${VIEWS.map(
              (v) => html`<button
                type="button"
                role="radio"
                data-view=${v}
                aria-checked=${v === current ? 'true' : 'false'}
                tabindex=${v === current ? '0' : '-1'}
                @click=${() => this.setView(v)}
              >
                ${v === 'horizontal' ? 'Horizontal' : 'Vertical'}
              </button>`,
            )}
          </div>
        </div>
      </div>
    `;
  }

  override render() {
    const { empty } = this._view;
    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          ${this.renderLegend()} ${this.renderToolbar()}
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
    'ui9000-arc-diagram-chart': Ui9000ArcDiagramChart;
  }
}

export function registerArcDiagramChart(): void {
  if (!customElements.get('ui9000-arc-diagram-chart')) {
    customElements.define('ui9000-arc-diagram-chart', Ui9000ArcDiagramChart);
  }
}

registerArcDiagramChart();
