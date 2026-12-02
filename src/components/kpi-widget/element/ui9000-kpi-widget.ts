import { html, nothing, type PropertyValues } from 'lit';
import { styleMap } from 'lit/directives/style-map.js';
import { customElement, property, state } from 'lit/decorators.js';

import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import type { WidgetScale } from '../../../types/index.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import {
  captureUpdate,
  FigureHold,
  playUpdate,
  QuietOverflow,
  type UpdateSnapshot,
} from '../../../utils/template-motion.js';
import {
  getAdvancedSplitLayout,
  getKpiGridColumns,
  getKpiGridScrollAxis,
  MIN_KPI_CELL_WIDTH,
  visualisationChartType,
  normalizeKpiData,
  type AdvancedSplitLayout,
  type KpiCardModel,
  type KpiCardRole,
  type KpiGridScrollAxis,
  type KpiWidgetData,
  type KpiWidgetModel,
} from '../lib/index.js';
import { kpiWidgetStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

/**
 * Entrance timing (ms). A row of cards arrives as a gentle wave, left to right: each card's name
 * rises, its figure counts up, then its chips pop. The advanced layout leads with the main figure,
 * lets the nested chart build beside it, and brings the supporting KPIs in underneath.
 */
const ENTER = {
  title: 40,
  first: 90,
  /** Supporting KPIs under an advanced chart start once the main figure is on its way. */
  supporting: 520,
  step: 70,
  /** A row never takes longer than this to finish staggering. */
  spread: 360,
} as const;

function waveStep(count: number): number {
  return count <= 1 ? 0 : Math.min(ENTER.step, ENTER.spread / (count - 1));
}

@customElement('ui9000-kpi-widget')
export class Ui9000KpiWidget extends Ui9000ChartElement {
  static override styles = [kpiWidgetStyles, chartShellStyles];

  @property({ type: String, attribute: 'scale' })
  scale: WidgetScale = 'default';

  @state()
  private _model: KpiWidgetModel = { layout: 'empty', cards: [], supporting: [] };

  @state()
  private _gridColumns = 1;

  @state()
  private _scrollAxis: KpiGridScrollAxis = 'vertical';

  @state()
  private _advancedSplit: AdvancedSplitLayout = 'horizontal';

  private _resizeObserver?: ResizeObserver;
  private _raf = 0;
  private _rendererLoading = false;
  /** Cards rise inside a scroll box: no scrollbar flash while they travel. */
  private readonly _quiet = new QuietOverflow(this, () =>
    this.renderRoot.querySelector<HTMLElement>('.kpi-supporting, .kpi-grid'),
  );
  /** A figure keeps its final width while it counts, so its unit and chip stay put. */
  private readonly _hold = new FigureHold(this, () => this.renderRoot.querySelectorAll<HTMLElement>('.kpi-value'));
  /** What the figures read before new data lands, so they count on from there. */
  private _update: UpdateSnapshot | null = null;

  override willUpdate(changed: PropertyValues): void {
    if (this.hasUpdated && changed.has('_model')) this._update = captureUpdate(this.shadowRoot);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._resizeObserver = new ResizeObserver(() => this.scheduleLayout());
    this._resizeObserver.observe(this);
  }

  override disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    cancelAnimationFrame(this._raf);
    super.disconnectedCallback();
  }

  override updated(changed: PropertyValues): void {
    if (changed.has('dataJson')) {
      this._model = normalizeKpiData(parseJsonAttr<KpiWidgetData>(this.dataJson, null));
      this.updateGridLayout();
      this.ensureChartRenderer();
    }
    // the model's cards are in the DOM now: play the entrance (or note an update)
    if (changed.has('_model') && this._model.layout !== 'empty') {
      this._hold.around(() => {
        this._quiet.around(() => this.motion.after(this.shadowRoot!));
        playUpdate(this.shadowRoot, this._update);
        this._update = null;
      });
    }
  }

  /** Nested viz uses `<ui9000-chart-renderer>` — load it only for advanced KPIs. */
  private ensureChartRenderer(): void {
    if (
      this._rendererLoading ||
      this._model.layout !== 'advanced' ||
      !this._model.visualisation
    ) {
      return;
    }
    this._rendererLoading = true;
    void import('../../chart-renderer/index.js').then(() => this.requestUpdate());
  }

  private scheduleLayout(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.updateGridLayout());
  }

  private updateGridLayout(): void {
    const layout = this._model.layout;
    const count =
      layout === 'advanced' ? this._model.supporting.length : this._model.cards.length;
    const columns = getKpiGridColumns(this.clientWidth, Math.max(count, 1));
    const scrollAxis = getKpiGridScrollAxis(columns, count);
    const split = getAdvancedSplitLayout(
      this.clientWidth,
      this.clientHeight,
      this._advancedSplit,
    );
    if (columns !== this._gridColumns) this._gridColumns = columns;
    if (scrollAxis !== this._scrollAxis) this._scrollAxis = scrollAxis;
    if (split !== this._advancedSplit) this._advancedSplit = split;
  }

  private renderBadge(card: KpiCardModel, at: number) {
    if (!card.status) return nothing;
    // pop delays are counted from the data phase (320 ms)
    return html`
      <span
        class="kpi-badge"
        data-variant=${card.status.variant}
        data-m="pop"
        data-m-slot="0"
        data-m-d=${Math.max(0, at - 320)}
      >${card.status.text}</span>
    `;
  }

  private renderValue(card: KpiCardModel, at: number) {
    const label = card.label;
    const unitLeft = label?.position === 'left' && label.text;
    const unitRight = label?.position === 'right' && label.text;
    const showIndicator = Boolean(card.showPercentage && card.indicator);

    return html`
      <div class="kpi-value-row" data-m="rise" data-m-slot="0" data-m-d=${at}>
        ${unitLeft ? html`<span class="kpi-unit">${unitLeft}</span>` : nothing}
        <h2
          class="kpi-value"
          data-m="value"
          data-m-slot="0"
          data-m-d=${at + 30}
          data-m-key=${card.id}
        >${card.value}</h2>
        ${card.suffix ? html`<span class="kpi-suffix">${card.suffix}</span>` : nothing}
        ${unitRight ? html`<span class="kpi-unit">${unitRight}</span>` : nothing}
        ${showIndicator
          ? html`
              <span class="kpi-indicator" data-m="pop" data-m-slot="0" data-m-d=${Math.max(0, at + 380 - 320)}>
                <span class="kpi-indicator-arrow" aria-hidden="true">›</span>
                ${card.indicator}
              </span>
            `
          : nothing}
      </div>
    `;
  }

  /** `at`: when this card starts its entrance (ms). */
  private renderCard(card: KpiCardModel, role: KpiCardRole, at: number) {
    const showName = !card.hideName;
    const showHeaderBadge = Boolean(card.status) && (role === 'single' || role === 'main');
    const showInlineBadge = Boolean(card.status) && !showHeaderBadge;

    return html`
      <article class="kpi-card" data-role=${role} aria-label=${card.name}>
        ${showName || showHeaderBadge
          ? html`
              <div class="kpi-header">
                ${showName
                  ? html`<p class="kpi-name" data-m="rise" data-m-slot="0" data-m-d=${at}>${card.name}</p>`
                  : html`<span></span>`}
                ${showHeaderBadge ? this.renderBadge(card, at + 260) : nothing}
              </div>
            `
          : nothing}
        ${this.renderValue(card, at + 50)}
        ${showInlineBadge || card.subtitle
          ? html`
              <div class="kpi-subtitle-row" data-m="rise" data-m-slot="0" data-m-d=${at + 150}>
                ${showInlineBadge ? this.renderBadge(card, at + 380) : nothing}
                ${card.subtitle ? html`<p class="kpi-subtitle">${card.subtitle}</p>` : nothing}
              </div>
            `
          : nothing}
      </article>
    `;
  }

  /** Footer blocks settle in after the last card has started. */
  private footerStart(): number {
    const model = this._model;
    if (model.layout === 'advanced') {
      return ENTER.supporting + waveStep(model.supporting.length) * Math.max(0, model.supporting.length - 1) + 140;
    }
    return ENTER.first + waveStep(model.cards.length) * Math.max(0, model.cards.length - 1) + 200;
  }

  private renderFooter() {
    const { target, showTimestamp, updatedAt } = this._model;
    const hasTarget = Boolean(target && String(target).length);
    const updated =
      showTimestamp && updatedAt
        ? new Date(updatedAt).toLocaleDateString('en-US')
        : '';
    if (!hasTarget && !updated) return nothing;

    return html`
      <div class="kpi-footer">
        ${hasTarget
          ? html`
              <div class="kpi-footer-block" data-m="rise" data-m-slot="0" data-m-d=${this.footerStart()}>
                <span class="kpi-footer-label">Target</span>
                <span class="kpi-footer-value">${target}</span>
              </div>
            `
          : html`<span></span>`}
        ${updated
          ? html`
              <div class="kpi-footer-block" data-m="rise" data-m-slot="0" data-m-d=${this.footerStart() + 50}>
                <span class="kpi-footer-label">Updated</span>
                <span class="kpi-footer-value">${updated}</span>
              </div>
            `
          : nothing}
      </div>
    `;
  }

  private renderAdvanced() {
    const main = this._model.main;
    if (!main) return nothing;
    const viz = this._model.visualisation;
    const chartType =
      viz && typeof viz === 'object'
        ? visualisationChartType({ visualisation: viz })
        : undefined;
    const supporting = this._model.supporting;
    const supportingStyle =
      supporting.length > 0
        ? styleMap({
            gridTemplateColumns: `repeat(${this._gridColumns}, minmax(${MIN_KPI_CELL_WIDTH}px, 1fr))`,
          })
        : nothing;

    return html`
      <div class="kpi-advanced">
        <div class="kpi-advanced-main">
          <article class="kpi-card" data-role="main" aria-label=${main.name}>
            <div class="kpi-header">
              <p class="kpi-name" data-m="rise" data-m-slot="0" data-m-d=${ENTER.first}>${main.name}</p>
              ${this.renderBadge(main, ENTER.first + 260)}
            </div>
            <div class="kpi-advanced-split" data-split=${this._advancedSplit}>
              <div class="kpi-advanced-value">${this.renderValue(main, ENTER.first + 60)}</div>
              ${viz && chartType
                ? html`
                    <div class="kpi-advanced-chart">
                      <ui9000-chart-renderer
                        data=${JSON.stringify(viz)}
                        chart-type=${chartType}
                        scale=${this.scale}
                        show-header="false"
                        show-legend="false"
                        show-grid
                        show-tooltip
                      ></ui9000-chart-renderer>
                    </div>
                  `
                : nothing}
            </div>
          </article>
        </div>
        ${supporting.length
          ? html`
              <div
                class="kpi-supporting"
                data-scroll=${this._scrollAxis}
                style=${supportingStyle}
              >
                ${supporting.map((card, k) =>
                  this.renderCard(card, 'supporting', ENTER.supporting + k * waveStep(supporting.length)),
                )}
              </div>
            `
          : nothing}
      </div>
    `;
  }

  override render() {
    const model = this._model;
    const layout = model.layout;
    const single = layout === 'single';
    const title = model.title;

    const gridStyle =
      layout === 'grid'
        ? styleMap({
            gridTemplateColumns: `repeat(${this._gridColumns}, minmax(${MIN_KPI_CELL_WIDTH}px, 1fr))`,
          })
        : nothing;

    return html`
      <div
        class="kpi-root"
        data-layout=${layout}
        data-single=${single ? 'true' : 'false'}
        data-actions=${this._hasHeaderActions ? 'true' : 'false'}
      >
        <div class="kpi-actions">
          <slot name="actions" @slotchange=${(event: Event) => this.onHeaderActionsSlotChange(event)}></slot>
        </div>
        ${title
          ? html`<div class="kpi-section-title" data-m="rise" data-m-slot="0" data-m-d=${ENTER.title}>${dsText(
              title,
              { size: 'sm' },
            )}</div>`

          : nothing}
        ${layout === 'empty'
          ? html`<div class="empty">${dsText('No KPI data', { size: 'md' })}</div>`
          : layout === 'advanced'
            ? this.renderAdvanced()
            : html`
                <div
                  class="kpi-grid"
                  data-layout=${single ? 'single' : 'grid'}
                  data-scroll=${this._scrollAxis}
                  style=${gridStyle}
                >
                  ${model.cards.map((card, k) =>
                    this.renderCard(
                      card,
                      single ? 'single' : 'grid',
                      ENTER.first + k * waveStep(model.cards.length),
                    ),
                  )}
                </div>
              `}
        ${this.renderFooter()}
        ${this.renderShellLabelTooltip()}
      </div>
    `;
  }
}

export function registerKpiWidget(): void {
  if (!customElements.get('ui9000-kpi-widget')) {
    customElements.define('ui9000-kpi-widget', Ui9000KpiWidget);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-kpi-widget': Ui9000KpiWidget;
  }
}
