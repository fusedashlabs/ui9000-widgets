import { html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { dsText } from '../../../element/ds-text.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import {
  formatRestoration,
  formatSites,
  normalizeDentalData,
  parseTooth,
  type DentalInput,
  type DentalModel,
  type DentalToothDatum,
  type DentalView,
} from '../lib/index.js';
import { DENTAL_COLORS, layoutArch, layoutFront, renderArchSvg, renderFrontSvg } from '../render/index.js';
import { dentalChartStyles } from './styles.js';

/** `show-*` arrive as the string "false" from `ui9000-chart-renderer`. */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

const VIEWS: ReadonlyArray<{ id: DentalView; label: string }> = [
  { id: 'front', label: 'Front' },
  { id: 'arch', label: 'Arch' },
];

/** Fallback layout size while the element has not been measured (jsdom, hidden tabs). */
const DEFAULT_SIZE = { width: 960, height: 520 } as const;

/** `tooth-select`: the tooth clicked, or `id: null` when the selection was cleared. */
export interface DentalToothSelectDetail {
  /** FDI number. */
  id: number | null;
  /** The number as the chart writes it. */
  label: string;
  name: string;
}

export interface DentalViewChangeDetail {
  view: DentalView;
}

let nextUid = 0;

@customElement('ui9000-dental-chart')
export class Ui9000DentalChart extends Ui9000ChartElement {
  static override styles = [dentalChartStyles, chartShellStyles];

  /** `front` (teeth from the front, with their biting surfaces) or `arch` (both arches from above). */
  @property({ type: String, reflect: true })
  view: DentalView = 'front';

  /** `fdi`, `universal` or `palmer`; empty follows the data's `numbering`, else what its numbers look like. */
  @property({ type: String })
  numbering = '';

  /** FDI number (or the number in the chart's numbering) of the tooth that starts selected. */
  @property({ type: String, attribute: 'selected-tooth' })
  selectedTooth = '';

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  @property({ converter: flagConverter, attribute: 'show-legend' })
  showLegend = true;

  /** The Front / Arch switch. */
  @property({ converter: flagConverter, attribute: 'show-toolbar' })
  showToolbar = true;

  @property({ type: String, reflect: true })
  theme = '';

  @state()
  private _model: DentalModel = normalizeDentalData(null);

  @state()
  private _selected: number | null = null;

  @state()
  private _size: { width: number; height: number } = { ...DEFAULT_SIZE };

  private readonly _uid = `ui9000-dental-${++nextUid}`;
  private _resizeObserver?: ResizeObserver;
  private _raf = 0;

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof ResizeObserver === 'undefined') return;
    this._resizeObserver = new ResizeObserver(() => this.scheduleMeasure());
    this._resizeObserver.observe(this);
  }

  override disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    cancelAnimationFrame(this._raf);
    super.disconnectedCallback();
  }

  override willUpdate(changed: PropertyValues): void {
    if (changed.has('dataJson') || changed.has('numbering')) {
      this._model = normalizeDentalData(parseJsonAttr<DentalInput | null>(this.dataJson, null), this.numbering);
    }
    if (changed.has('selectedTooth') || changed.has('dataJson') || changed.has('numbering')) {
      this._selected = this.readSelected();
    }
  }

  /** The plot appears with the first data, and the toolbar row can change its height: measure again. */
  override updated(changed: PropertyValues): void {
    if (changed.has('dataJson') || changed.has('view') || changed.has('showLegend') || changed.has('showToolbar')) {
      this.scheduleMeasure();
    }
  }

  override firstUpdated(): void {
    this.scheduleMeasure();
  }

  private readSelected(): number | null {
    const raw = this.selectedTooth.trim();
    if (!raw) return null;
    return parseTooth(raw, this._model.numbering) ?? parseTooth(raw, 'fdi');
  }

  private scheduleMeasure(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => {
      const plot = this.renderRoot.querySelector<HTMLElement>('.plot');
      if (!plot) return;
      const width = Math.round(plot.clientWidth);
      const height = Math.round(plot.clientHeight);
      if (width > 0 && height > 0 && (width !== this._size.width || height !== this._size.height)) {
        this._size = { width, height };
      }
    });
  }

  private emit<T>(name: string, detail: T): void {
    this.dispatchEvent(new CustomEvent<T>(name, { detail, bubbles: true, composed: true }));
  }

  private setView(view: DentalView): void {
    if (view === this.view) return;
    this.closeTooltip();
    this.view = view;
    this.emit<DentalViewChangeDetail>('view-change', { view });
  }

  private select(tooth: DentalToothDatum): void {
    const next = this._selected === tooth.id ? null : tooth.id;
    this._selected = next;
    this.emit<DentalToothSelectDetail>(
      'tooth-select',
      next === null ? { id: null, label: '', name: '' } : { id: tooth.id, label: tooth.label, name: tooth.name },
    );
  }

  private showToothTooltip(tooth: DentalToothDatum, event: MouseEvent): void {
    if (!this.showTooltip) return;
    const rows: Array<{ label: string; value: string }> = [{ label: 'Tooth', value: tooth.label }];
    if (tooth.missing) rows.push({ label: 'Status', value: 'Missing' });
    else if (tooth.status) rows.push({ label: 'Status', value: tooth.status.label });
    const restoration = formatRestoration(tooth.restoration);
    if (restoration) rows.push({ label: 'Restoration', value: restoration });
    if (!tooth.missing && tooth.probingDepth) rows.push({ label: 'Probing depth', value: formatSites(tooth.probingDepth) });
    if (!tooth.missing && tooth.gingivalMargin) rows.push({ label: 'Gingival margin', value: formatSites(tooth.gingivalMargin) });
    this.openTooltip(event, { title: tooth.name, body: tooth.note || undefined, rows });
  }

  private renderToolbar() {
    if (!this.showToolbar) return nothing;
    return html`<div class="views" role="group" aria-label="View">
      ${VIEWS.map(
        (v) => html`<button
          type="button"
          class="view ${v.id === this.view ? 'on' : ''}"
          aria-pressed=${v.id === this.view ? 'true' : 'false'}
          @click=${() => this.setView(v.id)}
        >
          ${v.label}
        </button>`,
      )}
    </div>`;
  }

  private renderLegend(model: DentalModel) {
    if (!this.showLegend) return nothing;
    const items: unknown[] = [];
    if (model.hasPerio && this.view === 'front') {
      items.push(html`<span class="key"><span class="line" style=${`background:${DENTAL_COLORS.probingDepth}`}></span>Probing depth</span>`);
      items.push(html`<span class="key"><span class="line" style=${`background:${DENTAL_COLORS.gingivalMargin}`}></span>Gingival margin</span>`);
    }
    for (const status of model.statuses) {
      items.push(html`<span class="key"><span class="swatch" style=${`background:${status.color}`}></span>${status.label}</span>`);
    }
    const restorations = new Set(model.teeth.filter((t) => !t.missing).map((t) => t.restoration));
    if (restorations.has('ceramic-crown')) {
      items.push(html`<span class="key"><span class="swatch" style=${`background:${DENTAL_COLORS.ceramicShade}`}></span>Ceramic crown</span>`);
    }
    if (restorations.has('metal-crown')) {
      items.push(html`<span class="key"><span class="swatch" style=${`background:${DENTAL_COLORS.metal}`}></span>Metal crown</span>`);
    }
    if (restorations.has('implant')) {
      items.push(html`<span class="key"><span class="swatch" style=${`background:${DENTAL_COLORS.implant}`}></span>Implant</span>`);
    }
    if (model.teeth.some((t) => t.missing)) {
      items.push(html`<span class="key"><span class="swatch dashed"></span>Missing</span>`);
    }
    return items.length ? html`<div class="legend" part="legend">${items}</div>` : nothing;
  }

  private renderPlot(model: DentalModel) {
    const handlers = {
      selected: this._selected,
      onEnter: (tooth: DentalToothDatum, event: MouseEvent) => this.showToothTooltip(tooth, event),
      onLeave: () => this.closeTooltip(),
      onSelect: (tooth: DentalToothDatum) => this.select(tooth),
    };
    const { width, height } = this._size;
    return this.view === 'arch'
      ? renderArchSvg(layoutArch(model, width, height), this._uid, handlers)
      : renderFrontSvg(layoutFront(model, width, height), this._uid, handlers);
  }

  override render() {
    const model = this._model;
    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          ${model.empty
            ? html`<div class="empty" part="empty">${dsText('No data', { size: 'md' })}</div>`
            : html`
                <div class="bar">${this.renderToolbar()}${this.renderLegend(model)}</div>
                <div class="plot" part="chart">${this.renderPlot(model)}</div>
              `}
          ${this.renderShellLabelTooltip()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-dental-chart': Ui9000DentalChart;
  }
}

export function registerDentalChart(): void {
  if (!customElements.get('ui9000-dental-chart')) {
    customElements.define('ui9000-dental-chart', Ui9000DentalChart);
  }
}

registerDentalChart();
