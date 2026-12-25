import { html, nothing, svg, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { styleMap } from 'lit/directives/style-map.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { dispatchUi9000Select } from '../../../element/dispatch-ui9000.js';
import { dsText } from '../../../element/ds-text.js';
import { subscribeHostTheme } from '../../../element/theme-watch.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import { renderZoomButtons, zoomControlsStyles } from '../../../element/zoom-controls.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import { resolveHeaderTitle } from '../../../utils/chart-shell.js';
import {
  GALLEY_ICON,
  isForSale,
  LAVATORY_ICON,
  MIN_ROWS,
  normalizeAircraftSeatMap,
  seatBeside,
  seatIds,
  type AircraftSeatMapModel,
  type SeatMapSeat,
  type SeatStatus,
} from '../lib/index.js';
import {
  accessibleMark,
  canPick,
  createSeatMapView,
  drawSeatMap,
  seatClass,
  seatMapPalette,
  seatShape,
  type SeatMapView,
} from '../render/index.js';
import { seatMapStyles } from './styles.js';

/** `show-*` flags arrive as the string "false" from `ui9000-chart-renderer`, which a plain Boolean reads as on. */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

const CLASS_LABEL = { business: 'Business', economy: 'Economy' } as const;
const STATUS_LABEL: Record<SeatStatus, string> = {
  available: 'Available',
  booked: 'Booked',
  selected: 'Selected',
  restricted: 'Restricted',
  keptEmpty: 'Kept empty',
};

/** Space kept between the legend and the wing above it, in pixels. */
const LEGEND_GAP = 8;
/** Space between the plane and a legend under it, as the legend's margin in the styles. */
const LEGEND_MARGIN = 12;
/** Up to this width, as on a phone held upright, the tail comes too close to the legend to stand beside it. */
const NARROW_CARD = 420;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A single-aisle plane from above, laid out from its rows, with each seat available, booked or selected. */
@customElement('ui9000-aircraft-seat-map')
export class Ui9000AircraftSeatMap extends Ui9000ChartElement {
  static override styles = [chartShellStyles, zoomControlsStyles, seatMapStyles];

  /** Text before the counts under the title, over the data's `subtitle` as `chart-title` is over its `name`. */
  @property({ type: String, attribute: 'chart-subtitle' })
  chartSubtitle = '';

  @property({ converter: flagConverter, attribute: 'show-legend' })
  showLegend = true;

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  /** Buttons to zoom in, out and back; dragging pans. `false` leaves the plane still. */
  @property({ converter: flagConverter, attribute: 'show-zoom' })
  showZoom = true;

  /** Clicking a free seat selects it, clicking it again lets it go. `false` makes the map a picture. */
  @property({ converter: flagConverter, attribute: 'selectable' })
  selectable = true;

  @state()
  private _zoomed = false;

  /** A click on its title folds the legend to that title, and opens it again. */
  @state()
  private _legendOpen = true;

  /**
   * How much of the legend's height the plane leaves free under it: none with the legend in the corner beside the tail,
   * half when the wing would be in its way there, all of it in a narrow card, where the legend goes under the plane.
   */
  @state()
  private _legendShare: 0 | 0.5 | 1 = 0;

  /** Height of the open legend, in pixels. */
  @state()
  private _legendHeight = 0;

  @state()
  private _model: AircraftSeatMapModel = normalizeAircraftSeatMap(null);

  private _seats = new Map<string, SeatMapSeat>();
  /** The viewer's selection, once it differs from the data's; the data's own list replaces it when that changes. */
  private _picked: Set<string> | null = null;
  private _given = '';
  /** The seat Tab stops at; the arrow keys move it. */
  @state()
  private _tabStop = '';
  private _view: SeatMapView | null = null;
  /** What the view was set up for: another plane or length starts from the whole plane again. */
  private _viewKey = '';

  private _resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.placeLegend());
  private _observed: Element | null = null;
  private _unwatchColors: (() => void) | null = null;

  override disconnectedCallback(): void {
    this._unwatchColors?.();
    this._resize?.disconnect();
    this._observed = null;
    this.dropView();
    super.disconnectedCallback();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // The base only redraws for another mode or page style; a host can also change its colours alone.
    this._unwatchColors = subscribeHostTheme(() => this.requestUpdate());
    if (!this.hasUpdated) return;
    this.syncView();
    this.placeLegend();
  }

  override willUpdate(changed: PropertyValues): void {
    if (!changed.has('dataJson')) return;
    const data = parseJsonAttr<{ selected?: unknown } | null>(this.dataJson, null);
    const given = [...seatIds(data?.selected)].sort().join(' ');
    if (given !== this._given) this._picked = null;
    this._given = given;
    this.buildModel(data);
  }

  private buildModel(data: unknown): void {
    this._model = normalizeAircraftSeatMap(data, this._picked ?? undefined);
    const seats = this._model.layout.rows.flatMap((row) => row.seats);
    this._seats = new Map(seats.map((seat) => [seat.id, seat]));
    if (!this._seats.has(this._tabStop)) this._tabStop = seats[0]?.id ?? '';
  }

  /** True while the viewer's selection differs from the data's. */
  get selectionChanged(): boolean {
    return this._picked !== null;
  }

  /** Back to the seats the data selects. Sends no event: the host asked for it. */
  resetSelection(): void {
    if (!this._picked) return;
    this._picked = null;
    this.closeTooltip();
    this.buildModel(parseJsonAttr<unknown>(this.dataJson, null));
  }

  override updated(changed: PropertyValues): void {
    this.syncView();
    this.placeLegend();
    if (changed.has('_model') && !this._model.empty) this.motion.after(this.shadowRoot!);
  }

  /** Pixels the plane leaves free under it for the legend. */
  private legendSpace(share: number = this._legendShare): number {
    return share * (this._legendHeight + LEGEND_MARGIN);
  }

  /** Beside the tail when the space under the wing, at the size the plane is drawn, is taller than the legend. */
  private placeLegend(): void {
    const body = this.renderRoot.querySelector<HTMLElement>('.widget-body');
    if (body !== this._observed) {
      this._resize?.disconnect();
      if (body) this._resize?.observe(body);
      this._observed = body;
    }
    const legend = this.renderRoot.querySelector<HTMLElement>('.legend');
    if (!body || !legend) {
      this._view?.setRoom(0);
      return;
    }
    const { layout } = this._model;
    // Layout sizes: the card may still be scaling in.
    const { offsetWidth: width, offsetHeight: height } = body;
    // Folded, it keeps the room it takes when open: the zoomed plane has use for it, and the card does not jump.
    if (this._legendOpen) this._legendHeight = legend.offsetHeight;
    const clearsWing = (share: number) => {
      const space = this.legendSpace(share);
      const scale = Math.min(width / 1200, (height - space) / layout.height);
      return (layout.height - layout.wingBottom) * scale + space >= this._legendHeight + LEGEND_GAP;
    };
    this._legendShare = clearsWing(0) ? 0 : width > NARROW_CARD && clearsWing(0.5) ? 0.5 : 1;
    const free = this._legendOpen ? 0 : this.legendSpace();
    const pixels = this.renderRoot.querySelector<SVGSVGElement>('.plane')?.getScreenCTM?.()?.a;
    this._view?.setRoom(pixels ? free / pixels : 0);
  }

  private dropView(): void {
    this._view?.destroy();
    this._view = null;
  }

  /** Zoom and pan follow the drawing: set up when it appears, reset when the plane changes, gone when it is. */
  private syncView(): void {
    const svg = this.showZoom ? (this.renderRoot.querySelector<SVGSVGElement>('.plane') ?? null) : null;
    const { aircraft, layout } = this._model;
    const key = `${aircraft.id} ${layout.height} ${layout.wingShift}`;
    if (this._view && this._view.svg !== svg) {
      this._view.resize(layout.height);
      this.dropView();
      this._zoomed = false;
    }
    if (svg && !this._view) {
      this._view = createSeatMapView(svg, svg.querySelector<SVGGElement>('.view')!, layout.height, (zoomed) => {
        this.closeTooltip();
        this._zoomed = zoomed;
      });
    } else if (key !== this._viewKey) {
      this._view?.resize(layout.height);
    }
    this._viewKey = key;
  }

  protected override headerTitle(): string {
    if (!this.showHeader) return '';
    return super.headerTitle() || (this._model.empty ? '' : this._model.aircraft.label);
  }

  /**
   * "Boston to Miami · 178 seats · 8 booked": the host's own text first. The plane is not added: its rows and exits may be
   * another one's than the aircraft it is drawn from, so only the host can name it.
   */
  private summary(): string {
    const { counts, layout, maxSelected, requestedRows, raised, subtitle } = this._model;
    return [
      this.chartSubtitle.trim() || subtitle,
      plural(counts.total, 'seat'),
      requestedRows > layout.rows.length ? `showing ${layout.rows.length} of ${requestedRows} rows` : '',
      raised ? `at least ${MIN_ROWS} rows` : '',
      counts.booked ? `${counts.booked} booked` : '',
      this.selectable && maxSelected
        ? `${counts.selected} of ${maxSelected} selected`
        : counts.selected
          ? `${counts.selected} selected`
          : '',
    ]
      .filter(Boolean)
      .join(' · ');
  }

  /**
   * As many seats are selected as the data's `maxSelected` allows; one has to go before another can be picked. Never
   * with a limit of 1: there the next seat takes the place of the last.
   */
  private get full(): boolean {
    const { counts, maxSelected } = this._model;
    return this.selectable && maxSelected > 1 && counts.selected >= maxSelected;
  }

  private seatAt(event: Event): SeatMapSeat | undefined {
    const target = event.target instanceof Element ? event.target.closest('[data-seat]') : null;
    return this._seats.get(target?.getAttribute('data-seat') ?? '');
  }

  private mark(seat: SeatMapSeat, selected: boolean): void {
    const { counts } = this._model;
    seat.status = selected ? 'selected' : seat.booked ? 'booked' : 'available';
    counts.selected += selected ? 1 : -1;
    if (seat.booked) counts.booked += selected ? -1 : 1;
  }

  /**
   * Selects a free seat or lets a selected one go, and tells the host with one `ui9000-select`. Other seats stay as they
   * are, unless only one can be selected: then the selection moves.
   */
  private toggle(seat: SeatMapSeat): void {
    if (!canPick(seat, this.full)) return;
    const selected = seat.status !== 'selected';
    if (selected && this._model.maxSelected === 1) {
      for (const other of this._seats.values()) if (other.status === 'selected') this.mark(other, false);
    }
    this.mark(seat, selected);
    const all = [...this._seats.values()].filter((s) => s.status === 'selected').map((s) => s.id);
    const given = this._given.split(' ').filter((id) => this._seats.has(id) && isForSale(this._seats.get(id)!));
    // Clicked back to what the data selects: nothing of the viewer's own is left to keep.
    this._picked = given.length === all.length && given.every((id) => all.includes(id)) ? null : new Set(all);
    this.requestUpdate();
    dispatchUi9000Select(this, { id: seat.id, seatClass: seat.seatClass, selected, seats: all });
  }

  private onClick = (event: MouseEvent): void => {
    const seat = this.selectable ? this.seatAt(event) : undefined;
    if (!seat) return;
    this._tabStop = seat.id;
    this.toggle(seat);
    if (this.showTooltip) this.openSeatTooltip(event, seat);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const seat = this.selectable ? this.seatAt(event) : undefined;
    if (!seat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.toggle(seat);
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const next = seatBeside(this._model.layout, seat.id, event.key);
    if (!next) return;
    this._tabStop = next.id;
    this._view?.center(next.x + 6, next.y + 7);
    this.renderRoot.querySelector<SVGGElement>(`[data-seat="${next.id}"]`)?.focus();
  };

  private onPointerMove = (event: MouseEvent): void => {
    if (!this.showTooltip) return;
    const seat = this.seatAt(event);
    if (seat) this.openSeatTooltip(event, seat);
    else this.closeTooltip();
  };

  private openSeatTooltip(event: MouseEvent, seat: SeatMapSeat): void {
    const { counts, maxSelected } = this._model;
    this.openTooltip(event, {
      title: `Seat ${seat.id}`,
      rows: [
        { label: 'Class', value: CLASS_LABEL[seat.seatClass] },
        { label: 'Status', value: STATUS_LABEL[seat.status] },
        ...(seat.accessible ? [{ label: 'Type', value: 'Accessible' }] : []),
        ...(this.full && seat.status === 'available'
          ? [{ label: 'Limit reached', value: `${counts.selected} of ${maxSelected} selected` }]
          : []),
      ],
    });
  }

  private renderLegend() {
    const item = (label: string, viewBox: string, mark: unknown) =>
      html`<li><svg viewBox=${viewBox} aria-hidden="true">${mark}</svg>${label}</li>`;
    const statuses: SeatStatus[] = ['available', 'booked', 'selected'];
    if (this._model.counts.restricted) statuses.push('restricted');
    if (this._model.counts.keptEmpty) statuses.push('keptEmpty');
    return html`<div class="legend ${this._legendShare < 1 ? 'beside' : ''} ${this._legendOpen ? '' : 'folded'}">
      <button
        id="legend-plane"
        type="button"
        aria-expanded=${this._legendOpen ? 'true' : 'false'}
        @click=${() => (this._legendOpen = !this._legendOpen)}
      >
        Legend<svg class="fold-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"></path></svg>
      </button>
      ${this._legendOpen ? html`<ul aria-labelledby="legend-plane">
        ${item(
          'Exit',
          '0 0 16 16',
          svg`<rect class="exit" x="0.25" y="0.25" width="15.5" height="15.5" rx="2"></rect><path class="exit-arrow" d="M6 4l5 4-5 4z"></path>`,
        )}
        ${item('Lavatory', '12 1047 16 16', svg`<path class="lavatory" d=${LAVATORY_ICON}></path>`)}
        ${item('Galley', '12 1070 16 16', svg`<path class="galley" d=${GALLEY_ICON}></path>`)}
      </ul>
      <div id="legend-seats">Seats</div>
      <ul aria-labelledby="legend-seats">
        ${statuses.map((status) =>
          item(STATUS_LABEL[status], '-1 -0.25 14 14', svg`<g class=${seatClass(status)}>${seatShape(status)}</g>`),
        )}
        ${this._model.counts.accessible ? item('Accessible', '0.9 0.65 10 10', accessibleMark) : nothing}
      </ul>` : nothing}
    </div>`;
  }

  override render() {
    const title = this.headerTitle();
    const { empty, counts } = this._model;
    // Read out with the header off too.
    const name = resolveHeaderTitle(this.chartTitle, this.dataJson, true);
    const legendSpace = this.showLegend ? this.legendSpace() : 0;
    const colors = seatMapPalette(this.themeMode(), readThemeFromElement(this), this.styleId());
    return html`
      <div class="widget-shell" part="shell" style=${styleMap(colors)}>
        ${this.renderShellHeader(title, { subtitle: empty ? undefined : this.summary() })}
        ${empty
          ? html`<div class="empty" part="empty">${dsText('No data', { size: 'md' })}</div>`
          : html`<div
              class="widget-body ${this._zoomed ? 'zoomed' : ''} ${this.selectable ? 'selectable' : ''} ${this.full ? 'full' : ''}"
              style=${styleMap({ '--legend-space': `${legendSpace}px` })}
              @click=${this.onClick}
              @keydown=${this.onKeyDown}
              @pointermove=${this.onPointerMove} @pointerleave=${() => this.closeTooltip()}>
              ${drawSeatMap(
                this._model,
                `Seat map: ${name ? `${name} · ` : ''}${this.summary()}. ${counts.business} business, ${counts.economy} economy.`,
                this.selectable
                  ? {
                      tabStop: this._tabStop,
                      full: this.full,
                      describe: (seat) =>
                        `Seat ${seat.id}, ${CLASS_LABEL[seat.seatClass]}, ${seat.accessible ? 'Accessible, ' : ''}${STATUS_LABEL[seat.status]}${this.full && seat.status === 'available' ? ', limit reached' : ''}`,
                    }
                  : null,
              )}
              ${this.showZoom
                ? html`<div class="zoom-controls">
                    ${renderZoomButtons({
                      viewChanged: this._zoomed,
                      onReset: () => this._view?.reset(),
                      onZoom: (factor) => this._view?.zoomBy(factor),
                    })}
                  </div>`
                : nothing}
              ${this.showLegend ? this.renderLegend() : nothing}
            </div>`}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-aircraft-seat-map': Ui9000AircraftSeatMap;
  }
}

export function registerAircraftSeatMap(): void {
  if (!customElements.get('ui9000-aircraft-seat-map')) {
    customElements.define('ui9000-aircraft-seat-map', Ui9000AircraftSeatMap);
  }
}
