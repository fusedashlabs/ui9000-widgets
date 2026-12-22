import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { getSankeyDimensions, parseJsonAttr } from '../../../utils/chart-helpers.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import {
  applyColumnFilters,
  formatAdvancedSankeyValue,
  formatCapitalizedWords,
  formatShare,
  normalizeAdvancedSankeyData,
  type AdvancedSankeyFilters,
  type AdvancedSankeyInput,
  type AdvancedSankeyModel,
} from '../lib/index.js';
import { renderAdvancedSankeyChart } from '../render/draw.js';
import { advancedSankeyStyles } from './styles.js';

/** `show-*` / `editable` arrive as the string "false" from `ui9000-chart-renderer`. */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

/** Events the host listens to when `editable` is on. All bubble and are composed. */
export interface AdvancedSankeyColumnChangeDetail {
  index: number;
  dimension: string;
}
export interface AdvancedSankeyColumnFilterDetail {
  index: number;
  /** The chosen node label; `''` is All. */
  value: string;
}
export interface AdvancedSankeyColumnRemoveDetail {
  index: number;
}

const MIN_COLUMNS = 2;

@customElement('ui9000-advanced-sankey-chart')
export class Ui9000AdvancedSankeyChart extends Ui9000ChartElement {
  static override styles = [advancedSankeyStyles, chartShellStyles];

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  /** The header pickers, the add button and the remove buttons. Off: a plain read-only plot. */
  @property({ converter: flagConverter })
  editable = true;

  /** Node id whose flows start highlighted. */
  @property({ type: String, attribute: 'selected-node' })
  selectedNode = '';

  @property({ type: String, reflect: true })
  theme = '';

  /** Local "All ▾" choices per column index; reset when the data changes. */
  @state()
  private _filters: AdvancedSankeyFilters = {};

  @state()
  private _model: AdvancedSankeyModel | null = null;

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
    if (changed.has('dataJson')) this._filters = {};
  }

  override updated(changed: PropertyValues): void {
    if (chartPropsChanged(changed) || changed.has('_filters') || changed.has('editable') || changed.has('selectedNode')) {
      this.scheduleDraw();
    }
  }

  protected override onThemeChange(): void {
    this.scheduleDraw();
  }

  private scheduleDraw(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.draw());
  }

  private parse(): AdvancedSankeyModel {
    const full = this.withSeriesMode(() => normalizeAdvancedSankeyData(parseJsonAttr<AdvancedSankeyInput>(this.dataJson, [])));
    return applyColumnFilters(full, this._filters);
  }

  private emit<T>(name: string, detail: T): void {
    this.dispatchEvent(new CustomEvent<T>(name, { detail, bubbles: true, composed: true }));
  }

  private draw(): void {
    const root = this.shadowRoot?.querySelector('.chart-root') as HTMLElement | null;
    if (!root) return;

    const model = this.parse();
    // Header and empty state read this; set it before the early return.
    this._model = model;
    if (!model.links.length) {
      root.replaceChildren();
      return;
    }

    const { width, height } = getSankeyDimensions(root);
    const snap = this.motion.before(root);
    renderAdvancedSankeyChart(root, {
      model,
      width,
      height,
      theme: readThemeFromElement(this),
      selectedNode: this.selectedNode,
      onSelect: (id) => this.emit('node-select', { id }),
      onLinkHover: this.showTooltip
        ? ({ sourceLabel, targetLabel, value, event }) =>
            this.openTooltip(event, {
              rows: [
                { label: 'From', value: formatCapitalizedWords(sourceLabel) },
                { label: model.valueLabel || 'Value', value: formatAdvancedSankeyValue(value) },
                { label: 'To', value: formatCapitalizedWords(targetLabel) },
              ],
            })
        : undefined,
      onLinkLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
      onNodeHover: this.showTooltip
        ? ({ label, value, share, event }) =>
            this.openTooltip(event, {
              rows: [
                { label: '', value: formatCapitalizedWords(label) },
                { label: model.valueLabel || 'Value', value: `${formatAdvancedSankeyValue(value)} · ${formatShare(share)}` },
              ],
            })
        : undefined,
      onNodeLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
    });
    this.motion.after(root, snap);
  }

  private renderColumn(model: AdvancedSankeyModel, index: number) {
    const column = model.columns[index];
    const removable = this.editable && model.columns.length > MIN_COLUMNS;
    const filter = this._filters[index] ?? '';
    return html`
      <div class="column" part="column" data-column=${index}>
        <label class="picker">
          <select
            aria-label=${`Column ${index + 1} dimension`}
            ?disabled=${!this.editable || model.dimensions.length < 2}
            @change=${(e: Event) =>
              this.emit<AdvancedSankeyColumnChangeDetail>('column-change', {
                index,
                dimension: (e.target as HTMLSelectElement).value,
              })}
          >
            ${model.dimensions.length
              ? model.dimensions.map((d) => html`<option value=${d.value} ?selected=${d.value === column.dimension}>${d.label}</option>`)
              : html`<option selected>${column.label}</option>`}
          </select>
        </label>
        <label class="filter">
          <select
            aria-label=${`Column ${index + 1} filter`}
            @change=${(e: Event) => {
              const value = (e.target as HTMLSelectElement).value;
              this._filters = { ...this._filters, [index]: value };
              this.emit<AdvancedSankeyColumnFilterDetail>('column-filter', { index, value });
            }}
          >
            <option value="" ?selected=${!filter}>All</option>
            ${column.filterOptions.map((label) => html`<option value=${label} ?selected=${label === filter}>${label}</option>`)}
          </select>
        </label>
        ${removable
          ? html`<button
              class="remove"
              type="button"
              aria-label=${`Remove column ${index + 1}`}
              @click=${() => this.emit<AdvancedSankeyColumnRemoveDetail>('column-remove', { index })}
            >
              ✕
            </button>`
          : nothing}
      </div>
    `;
  }

  override render() {
    const model = this._model;
    const empty = !model || model.links.length === 0;
    const columns = model?.columns ?? [];

    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          <div class="plot ${this.editable ? 'editable' : ''}">
            ${!empty
              ? html`<div class="columns" part="columns" style=${`grid-template-columns:repeat(${columns.length},1fr)`}>
                    ${columns.map((_, i) => this.renderColumn(model, i))}
                  </div>
                  <div class="rule"></div>`
              : nothing}
            <div class="chart-root" part="chart" ?hidden=${empty}></div>
            ${!empty && this.editable
              ? html`<button
                  class="add"
                  type="button"
                  aria-label="Add column"
                  @click=${() => this.emit('column-add', { index: columns.length })}
                >
                  +
                </button>`
              : nothing}
          </div>
          ${empty
            ? html`<div class="empty" part="empty">
                ${dsText(
                  model?.circular
                    ? 'Circular dependency detected in the data — this cannot be drawn as a Sankey.'
                    : 'No data',
                  { size: 'md' },
                )}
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
    'ui9000-advanced-sankey-chart': Ui9000AdvancedSankeyChart;
  }
}

export function registerAdvancedSankeyChart(): void {
  if (!customElements.get('ui9000-advanced-sankey-chart')) {
    customElements.define('ui9000-advanced-sankey-chart', Ui9000AdvancedSankeyChart);
  }
}

registerAdvancedSankeyChart();
