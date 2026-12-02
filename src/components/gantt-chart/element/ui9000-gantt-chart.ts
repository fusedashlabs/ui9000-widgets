import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { renderChartLegend } from '../../../element/chart-legend-render.js';
import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { getFlowSankeyDimensions, parseJsonAttr } from '../../../utils/chart-helpers.js';
import { swatchLegendEntries } from '../../../utils/chart-legend.js';
import { seriesColor } from '../../../utils/fusedash-visual.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import { formatCapitalizedWords } from '../../../utils/format-text.js';
import {
  formatDay,
  normalizeGanttData,
  toDay,
  type GanttInput,
  type GanttModel,
  type GanttTask,
} from '../lib/index.js';
import { renderGanttChart } from '../render/draw.js';
import { ganttStyles } from './styles.js';

interface GanttView {
  empty: boolean;
  legend: Array<{ label: string; color: string }>;
}

@customElement('ui9000-gantt-chart')
export class Ui9000GanttChart extends Ui9000ChartElement {
  static override styles = [ganttStyles, chartShellStyles];

  @property({ type: Boolean, attribute: 'show-legend' })
  showLegend = true;

  @property({ type: Boolean, attribute: 'show-tooltip' })
  showTooltip = true;

  /** The day the "Today" marker stands on (ISO date). Defaults to the clock. */
  @property({ type: String })
  today = '';

  @state()
  private _view: GanttView = { empty: true, legend: [] };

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

  private parseData(): GanttModel {
    return normalizeGanttData(parseJsonAttr<GanttInput | null>(this.dataJson, null));
  }

  /** One colour per phase: the payload's own, else the page's qualitative palette. */
  private groupColors(model: GanttModel): Map<string, string> {
    const mode = this.themeMode();
    const names = model.groups.length ? model.groups.map((g) => g.name) : [''];
    return this.withSeriesMode(
      () => new Map(names.map((name, i) => [name, seriesColor(i, model.colors[i], mode)] as const)),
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

  private tooltipRows(model: GanttModel, task: GanttTask): Array<{ label: string; value: string }> {
    const { labels } = model;
    const rows: Array<{ label: string; value: string }> = [{ label: '', value: task.milestone ? `◆ ${task.name}` : task.name }];
    if (task.group) rows.push({ label: labels.group, value: task.group });
    if (task.milestone) rows.push({ label: 'Date', value: formatDay(task.start, true) });
    else {
      rows.push({ label: labels.start, value: formatDay(task.start, true) });
      rows.push({ label: labels.end, value: formatDay(task.end, true) });
      rows.push({ label: 'Duration', value: `${task.end - task.start + 1} days` });
    }
    if (task.progress !== null) rows.push({ label: labels.progress, value: `${Math.round(task.progress * 100)}%` });
    if (task.assignee) rows.push({ label: labels.assignee, value: task.assignee });
    if (task.effort !== null) rows.push({ label: labels.effort, value: `${task.effort}h` });
    if (task.dependsOn.length) rows.push({ label: labels.dependsOn, value: task.dependsOn.join(', ') });
    return rows;
  }

  private draw(): void {
    const root = this.shadowRoot?.querySelector('.chart-root') as HTMLElement | null;
    if (!root) return;

    const model = this.parseData();
    const colors = this.groupColors(model);
    this._view = {
      empty: model.tasks.length === 0,
      legend: model.groups.map((group) => ({
        label: formatCapitalizedWords(group.name) || group.name,
        color: colors.get(group.name) ?? '',
      })),
    };
    if (!model.tasks.length) {
      root.replaceChildren();
      return;
    }

    const { width, height } = getFlowSankeyDimensions(root);
    const snap = this.motion.before(root);
    renderGanttChart(root, {
      model,
      width,
      height,
      theme: readThemeFromElement(this),
      colorFor: (group) => colors.get(group) ?? colors.values().next().value ?? '',
      today: toDay(this.today) ?? undefined,
      onHover: this.showTooltip
        ? ({ task, event }) => this.openTooltip(event, { rows: this.tooltipRows(model, task) })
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
    'ui9000-gantt-chart': Ui9000GanttChart;
  }
}

export function registerGanttChart(): void {
  if (!customElements.get('ui9000-gantt-chart')) {
    customElements.define('ui9000-gantt-chart', Ui9000GanttChart);
  }
}

registerGanttChart();
