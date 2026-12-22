import { html, nothing, svg, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

import { readThemeFromElement } from '../../../context/widget-context.js';
import { chartShellStyles, Ui9000ChartElement } from '../../../element/ui9000-chart-base.js';
import type { ChartTooltipContent } from '../../../element/chart-tooltip-portal.js';
import { parseJsonAttr } from '../../../utils/chart-helpers.js';
import { chartPropsChanged } from '../../../utils/lit-draw.js';
import { motionSettings } from '../../../motion/tokens.js';
import { createTextMeasure } from '../../matrix-chart/lib/heatmap-layout.js';
import { renderHeatmapGrid, setHeatmapSelectedRow } from '../../matrix-chart/render/heatmap-grid.js';
import {
  buildNetworkHeatmap,
  CONNECTION_RING_MAX,
  CONNECTION_RING_MIN,
  filterGraphByDate,
  FULL_RANGE,
  formatLegendValue,
  formatMetricValue,
  formatNodeValue,
  formatPointDate,
  getConnectionCounts,
  getConnectionList,
  getDataDates,
  getNetworkTopics,
  getNodeTopics,
  getPeriodSeries,
  graphThemeColors,
  legendRanges,
  nodeColor,
  nodeMatchesTopic,
  normalizeNetworkGraphData,
  rangeTrackOffset,
  slideThumb,
  sliderIndexFromPointer,
  thumbTrackPercent,
  trendColors,
  visibleNodeIds,
  type NetworkGraphInput,
  type NetworkGraphModel,
  type NetworkLegendRange,
  type NetworkLink,
  type NetworkNode,
  type NetworkRange,
  type NetworkTopic,
  type PeriodPoint,
} from '../lib/index.js';
import {
  networkNodeBoxes,
  networkNodeElement,
  networkNodeTagElement,
  panNetworkGraph,
  renderNetworkGraph,
  resetNetworkGraph,
  returnNetworkGraphHome,
  resizeNetworkGraph,
  setNetworkGraphActive,
  setNetworkGraphColors,
  setNetworkGraphPointed,
  setNetworkGraphSelectedLabel,
  setNetworkGraphTopic,
  setNetworkGraphWheelZoom,
  stopNetworkGraph,
  type SelectedLabel,
  updateNetworkGraphVisibility,
  zoomNetworkGraph,
} from '../render/draw.js';
import {
  focusLinkedNodes,
  renderFocusView,
  setFocusViewSelection,
  setFocusViewTopic,
} from '../render/focus-view.js';
import { renderMetricChart } from '../render/metric-chart.js';
import { networkPanelStyles } from './panel-styles.js';
import {
  CARD_CHART_MONTHS,
  markMoreBelow,
  renderCompactDetails,
  renderFocusHeader,
  renderNodeDetails,
  renderTimeline,
  renderMenuPicker,
  renderTopicSidebar,
  renderTrends,
  topicsCrowdLegend,
  type CardTab,
  type MenuPickerSlot,
  type MetricChartSlot,
} from './panels.js';
import { legendCheckStyles } from '../../../element/legend-check-styles.js';
import { networkGraphStyles } from './styles.js';
import { dsText } from '../../../element/ds-text.js';

/** Same diameters as map `DEFAULT_BUBBLES_RADIUS` (7 size steps). */
const LEGEND_BUBBLE_SIZES = [10, 15, 20, 25, 30, 35, 40];

type NetworkView = 'network' | 'heatmap';

const VIEWS: Array<{ value: NetworkView; label: string }> = [
  { value: 'network', label: 'Network' },
  { value: 'heatmap', label: 'Heatmap' },
];

/** Room kept between the view toggle and the heatmap texts next to it. */
const TOGGLE_GAP = 6;
/** Room between the selected node's tag (or the node) and the start of the connection curves. */
const FAN_GAP = 6;
/** Room the graph is nudged to leave between its nodes and names (the selected tag too) and the list's rings. */
const LIST_CLEARANCE = 24;
/** The nudge keeps the graph, and always the selected node, this far inside the stage. */
const STAGE_MARGIN = 16;
/** The connections list's band keeps this far from the stage's bottom, as from its top (clear of the controls). */
const LIST_BAND_EDGE = 64;
/**
 * Room the list leaves above the legend or the trends panel under it: a gap, and the 40px its scroll
 * area reaches past its box so the dots' rings are not cut (`.connections-scroll`), where rows show
 * while it scrolls.
 */
const LIST_OVERLAY_GAP = 12 + 40;
/** The band never gets shorter than this for them: a taller panel covers the list's end instead. */
const LIST_BAND_MIN = 160;
/** The list's glide to and from its raised place, as the reset button slides. */
const LIST_GLIDE_MS = 320;
const ZOOM_STEP = 1.4;
/** Padding of the heatmap pane, and the room under rows that fill it. */
const HEATMAP_PADDING_TOP = 8;
const HEATMAP_PADDING_X = 12;
const HEATMAP_BOTTOM_ROOM = 104;
/** Gap between the heatmap's last row, scrolled to the end, and the legend over it. */
const LEGEND_CLEARANCE = 8;
const HEATMAP_TITLE = 'Link values';
const TOTALS_TITLE = 'Total';

/** Narrower widgets show the details column under the graph, folded. */
const COMPACT_WIDTH = 900;
/** A node is in a topic by its type, by listing it, or by being named after it. */
const inTopic = (node: NetworkNode, name: string): boolean =>
  nodeMatchesTopic(node, name) || node.id === name || node.label === name;

/** From this width the topics sit in the timeline row, in front of the year. */
const DOCKED_TRENDS_WIDTH = 560;
/** The topic list of the timeline row leaves this much of the graph's top free. */
const DOCKED_LIST_TOP_ROOM = 56;
const DOCKED_LIST_MIN_HEIGHT = 160;
const TRENDS_LIST_HEIGHT = 320;
/** Top row: the host's data control sits between the view toggle and the zoom buttons. */
const TOGGLE_OFFSET = 12;
const ZOOM_ROOM = 96;
/** The connections toggle's label: its padding, checkbox and gap around the text. */
const CONNECTIONS_TOGGLE_CHROME = 14 + 17 + 8 + 16;
/** Right of the toggle: its margin, the reset button (counted shown, so the label never flickers as it slides) and the zoom buttons. */
const CONNECTIONS_TOGGLE_AFTER = 4 + 3 * (4 + 40);
/** The least room left between the toggle and what sits left of it in the top row. */
const CONNECTIONS_TOGGLE_CLEARANCE = 8;
const CONNECTIONS_TOGGLE_LABEL = 'Connections list';
const DATA_CONTROL_MIN_WIDTH = 160;
const TRENDS_MOTION_MS = 280;
const METRIC_CHART_HEIGHT = 170;
/** In the folded details of a narrow widget a chart fits the open part: its padding aside, and no lower than this. */
const FOLDED_CHART_ROOM = 40;
const MIN_FOLDED_CHART_HEIGHT = 120;
const DEFAULT_PERIOD = 6;

/** Nodes and links left by the legend (size window and node types) and the timeline. */
interface ShownGraph {
  model: NetworkGraphModel;
  range: NetworkRange;
  hiddenTypes: ReadonlySet<string>;
  date: number | null;
  nodes: NetworkNode[];
  links: NetworkLink[];
  /** Null while nothing is filtered out. */
  visibleIds: Set<string> | null;
  visibleLinkIds: Set<string> | null;
}

interface MetricChartSpec {
  series: PeriodPoint[];
  height: number;
  label?: string;
  unit?: string;
}

const upperFirst = (text: string): string => (text ? text[0].toUpperCase() + text.slice(1) : text);

let nextChartId = 0;

/**
 * `show-*` flags arrive as the string "false" from `ui9000-chart-renderer`; a plain `type: Boolean` would read any
 * present attribute as true, so `show-connections="false"` would turn the list on.
 */
const flagConverter = {
  fromAttribute: (value: string | null): boolean => value !== null && value !== 'false',
};

/**
 * How much of the connections list shows at screen height `y`: none past its scroll area, and the
 * fades its mask draws at its ends (`.connections-scroll[data-scrolled]`, `[data-more]`).
 */
function listShowing(list: HTMLElement, y: number): number {
  const box = list.getBoundingClientRect();
  if (y < box.top || y > box.bottom) return 0;
  const top = list.hasAttribute('data-scrolled') ? Math.min(1, Math.max(0, (y - box.top - 8) / 32)) : 1;
  const bottom = list.hasAttribute('data-more') ? Math.min(1, Math.max(0, (box.bottom - y) / 48)) : 1;
  return Math.min(top, bottom);
}

@customElement('ui9000-network-graph')
export class Ui9000NetworkGraph extends Ui9000ChartElement {
  static override styles = [networkGraphStyles, networkPanelStyles, legendCheckStyles, chartShellStyles];

  @property({ converter: flagConverter, attribute: 'show-legend' })
  showLegend = true;

  @property({ converter: flagConverter, attribute: 'show-tooltip' })
  showTooltip = true;

  /**
   * List of the selected node's connections, beside the graph. Off by default; the "Connections
   * list" checkbox over the graph, shown while a node is selected, lets the viewer turn it on.
   */
  @property({ converter: flagConverter, attribute: 'show-connections' })
  showConnections = false;

  /**
   * How the selected node shows its name and value: `tag`, a tag beside it (default), or `name`,
   * its name under it in bold. Viewers switch with the badge on the tag or beside the name, and
   * their choice holds for later selections.
   */
  @property({ attribute: 'selected-label' })
  selectedLabel: SelectedLabel = 'tag';

  /** The viewer's choice of `selectedLabel`, until the host sets it again. */
  @state()
  private _selectedLabel: SelectedLabel = 'tag';

  @state()
  private _empty = false;

  /** The view or the layout left how the graph opened: the reset button shows. */
  @state()
  private _viewChanged = false;

  @state()
  private _ranges: NetworkLegendRange[] = [];

  @state()
  private _range: NetworkRange = { ...FULL_RANGE };

  /** Node types unchecked in the legend: their nodes and links are hidden. */
  @state()
  private _hiddenTypes: ReadonlySet<string> = new Set();

  /** The legend's two sections, folded on open: the node types, and the size filter. */
  @state()
  private _legendOpen = false;

  /** Unset, the size section opens and folds with the types; once toggled, it keeps its own state. */
  @state()
  private _sizeOpen: boolean | undefined = undefined;

  /** The "Legend" title folds the whole legend to it, keeping how its sections were for when it opens. */
  @state()
  private _legendShut = false;

  @state()
  private _view: NetworkView = 'network';

  /** Selected node, shared by the graph, the heatmap and the connections panel. */
  @state()
  private _activeNodeId: string | null = null;

  /**
   * The selection a filter (the legend, the timeline) hid: it comes back when the node shows again,
   * unless the viewer picks a node or a topic meanwhile.
   */
  private _hiddenSelection: string | null = null;

  /** Side of the stage the connections list sits on: away from the selected node. */
  @state()
  private _connectionsSide: 'left' | 'right' = 'right';

  /** Node the list was last placed for; placed again only when the selection changes. */
  private _connectionsPlacedFor: string | null = null;
  private _placeRaf = 0;

  /** Date the graph is shown on; null for data without dates. */
  @state()
  private _date: number | null = null;

  @state()
  private _topicName: string | null = null;

  @state()
  private _trendsOpen = false;

  @state()
  private _trendsMoving = false;

  /** The topic list sits above the legend: the two do not fit side by side. */
  @state()
  private _trendsRaised = false;

  /** Picker whose list is open: the period or the focus view's topic. */
  @state()
  private _openPicker: string | null = null;

  /** Focus view of a node (the "+" of the selected node). */
  @state()
  private _focusId: string | null = null;

  /** Linked node picked in the focus view; its card replaces the topic sidebar. */
  @state()
  private _detailId: string | null = null;

  @state()
  private _detailsOpen = false;
  /**
   * The focus view's first pick has opened the folded details: later picks leave them as the viewer
   * set them. A new focus view starts over.
   */
  private _detailsShownForPick = false;

  @state()
  private _period = DEFAULT_PERIOD;

  @state()
  private _metricIndex = 0;

  @state()
  private _ascending = false;

  @state()
  private _cardTab: CardTab = 'statistics';

  @state()
  private _cardMetricIndex = 0;

  @state()
  private _layoutWidth = 0;

  @state()
  private _stageHeight = 0;

  @state()
  private _toggleWidth = 0;
  /** No room for the connections toggle's label: it shows as a round icon button. */
  @state()
  private _connectionsIconOnly = false;

  @state()
  private _toggleHeight = 0;

  /** A plain wheel zooms. Off by default: in the chat it scrolls the transcript. */
  @property({ type: Boolean, attribute: 'wheel-zoom' })
  wheelZoom = false;

  /** Shown over the stage, for the host to say why there is no graph. */
  @property({ type: String })
  message = '';

  private _fanRaf = 0;
  private _fitRaf = 0;
  private _glideRaf = 0;
  /** The legend and the trends panel: the list rises above them as they open and close. */
  private _overlayObserver?: ResizeObserver;
  private readonly _overlays = new Set<Element>();
  /** The list last fitted, and the bottom it got: a new list takes its place at once, without a glide. */
  private _fittedPanel: HTMLElement | null = null;
  private _panelBottom = LIST_BAND_EDGE;
  private _trendsTimer = 0;
  private _cardNodeId: string | null = null;
  private _shown: ShownGraph | null = null;
  private readonly _charts = new Map<string, MetricChartSpec>();

  /** The drawn graph no longer matches its data, theme or selection. */
  private _graphStale = true;
  /** Font the graph's names were measured in; another one lays them out again. */
  private _drawnFont: string | undefined;
  private _heatmapRevealed = false;
  private readonly _chartId = `ui9000-network-${(nextChartId += 1)}`;
  private _model: NetworkGraphModel | null = null;
  private _modelMode: 'light' | 'dark' | null = null;
  private _modelStyle: string | null = null;
  private _legendDrag?: {
    thumb: HTMLElement;
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
  };
  private _resizeObserver?: ResizeObserver;
  private _raf = 0;
  private _resizeRaf = 0;

  override connectedCallback(): void {
    super.connectedCallback();
    this._resizeObserver = new ResizeObserver(() => this.scheduleResize());
    this._resizeObserver.observe(this);
    this._overlayObserver = new ResizeObserver(() => this.fitConnectionsToOverlays());
    document.addEventListener('click', this._onDocumentClick);
  }

  protected override firstUpdated(): void {
    for (const selector of ['.network-layout', '.network-stage', '.view-toggle']) {
      const element = this.shadowRoot?.querySelector(selector);
      if (element) this._resizeObserver?.observe(element);
    }
  }

  override disconnectedCallback(): void {
    this._resizeObserver?.disconnect();
    this._overlayObserver?.disconnect();
    this._overlays.clear();
    this._fittedPanel = null;
    cancelAnimationFrame(this._glideRaf);
    cancelAnimationFrame(this._raf);
    cancelAnimationFrame(this._resizeRaf);
    cancelAnimationFrame(this._fanRaf);
    cancelAnimationFrame(this._fitRaf);
    window.clearTimeout(this._trendsTimer);
    document.removeEventListener('click', this._onDocumentClick);
    this.stopLegendDrag();
    const root = this.chartRoot();
    if (root) stopNetworkGraph(root);
    super.disconnectedCallback();
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has('dataJson')) {
      this._graphStale = true;
      // New buckets: the old slider window and selection no longer mean anything.
      this._range = { ...FULL_RANGE };
      this._hiddenTypes = new Set();
      this._focusId = null;
      this._detailId = null;
      this._model = null;
      this._modelMode = null;
      this._modelStyle = null;
      const model = this.model();
      this._activeNodeId = model.nodes.find((node) => node.selected)?.id ?? null;
      this._hiddenSelection = null;
      this._date = getDataDates(model).at(-1) ?? null;
      this._topicName = model.topics?.find((topic) => topic.selected)?.name ?? null;
    }
    // A topic picked while the selection is hidden is the viewer's latest choice: the old one stays gone.
    if (this.hasUpdated && changed.has('_topicName')) this._hiddenSelection = null;
    if (this.hasUpdated && (changed.has('_trendsOpen') || changed.has('_topicName'))) {
      this.clipTopicsWhileMoving();
    }
    // A list for a new selection opens on its side at once, not on the last one's for a frame.
    if (this.hasUpdated && this._activeNodeId && this.connectionsShown()) {
      if (this._connectionsPlacedFor !== this._activeNodeId) {
        this._connectionsSide = this.connectionsSideFor(this._activeNodeId) ?? this._connectionsSide;
      }
    }
    // A node the timeline or the legend hides closes its focus view and is no longer selected.
    const shown = this.shownGraph();
    if (this._activeNodeId && !shown.nodes.some((node) => node.id === this._activeNodeId)) {
      this._activeNodeId = null;
    }
    if (this._focusId && !shown.nodes.some((node) => node.id === this._focusId)) {
      this._focusId = null;
      this._detailId = null;
    }
    // Another node starts on its first metric.
    const cardNodeId = this._detailId ?? this._focusId;
    if (cardNodeId !== this._cardNodeId) {
      this._cardNodeId = cardNodeId;
      this._cardTab = 'statistics';
      this._cardMetricIndex = 0;
    }
  }

  override updated(changed: PropertyValues): void {
    if (changed.has('showTooltip') && !this.showTooltip) {
      this._labelTooltip = null;
      this.closeAllTooltips();
    }
    if (this.shouldRedraw(changed)) this.scheduleDraw();
    if (changed.has('_topicName')) {
      const root = this.chartRoot();
      if (root) setNetworkGraphTopic(root, this.topicNodeIds());
    }
    if (changed.has('wheelZoom')) {
      const root = this.chartRoot();
      if (root) setNetworkGraphWheelZoom(root, this.wheelZoom);
    }
    if (changed.has('selectedLabel')) {
      this._selectedLabel = this.selectedLabel === 'name' ? 'name' : 'tag';
      const root = this.chartRoot();
      if (root) setNetworkGraphSelectedLabel(root, this._selectedLabel);
    }
    this.schedulePlaceConnections();
    this.fitConnectionsToggle();
    this.observeOverlays();
    this.fitConnectionsToOverlays();
    this.markMoreConnections();
    const details = this.shadowRoot?.querySelector<HTMLElement>('.compact-body');
    if (details) markMoreBelow(details);
    // The panel may have moved: the curves follow once, not on every frame.
    this.scheduleFan();
    if (changed.has('_focusId') && this._focusId) {
      // Keyboard focus moves into the view, so Escape closes it at once.
      this.shadowRoot?.querySelector<HTMLElement>('.focus-overlay')?.focus({ preventScroll: true });
    }
    this.drawFocus();
    this.drawMetricCharts();
    cancelAnimationFrame(this._fitRaf);
    this._fitRaf = requestAnimationFrame(() => {
      this.fitTopics();
      this.fitHeatmapToLegend();
    });
  }

  /**
   * Whether the connections toggle's label fits the top row, between what sits left of it (the view
   * toggle, or the host's data control) and the stage's right edge; if not, it shows as an icon. Read
   * before the paint, so a narrow widget never shows the label over the view toggle.
   */
  private fitConnectionsToggle(): void {
    const root = this.shadowRoot;
    const toggle = root?.querySelector<HTMLElement>('.connections-toggle');
    const controls = root?.querySelector<HTMLElement>('.zoom-controls');
    const stage = root?.querySelector<HTMLElement>('.network-stage');
    if (!root || !toggle || !controls || !stage) return;
    let left = stage.getBoundingClientRect().left;
    for (const element of root.querySelectorAll<HTMLElement>('.view-toggle, .data-control')) {
      const box = element.getBoundingClientRect();
      if (box.width) left = Math.max(left, box.right);
    }
    const style = getComputedStyle(toggle);
    const text = createTextMeasure(style.fontFamily || 'Inter, sans-serif')(
      CONNECTIONS_TOGGLE_LABEL,
      parseFloat(style.fontSize) || 13,
    );
    const needed = CONNECTIONS_TOGGLE_CLEARANCE + text + CONNECTIONS_TOGGLE_CHROME + CONNECTIONS_TOGGLE_AFTER;
    const room = controls.getBoundingClientRect().right - left;
    const iconOnly = room > 0 && needed > room;
    if (iconOnly !== this._connectionsIconOnly) this._connectionsIconOnly = iconOnly;
  }

  /** Watches the legend and the trends panel the last render left, new ones as they come. */
  private observeOverlays(): void {
    const root = this.shadowRoot;
    if (!root || !this._overlayObserver) return;
    const current = new Set(root.querySelectorAll('.graph-legend, .trends-dock'));
    for (const element of this._overlays) {
      if (current.has(element)) continue;
      this._overlayObserver.unobserve(element);
      this._overlays.delete(element);
    }
    for (const element of current) {
      if (this._overlays.has(element)) continue;
      this._overlayObserver.observe(element);
      this._overlays.add(element);
    }
  }

  /**
   * The connections list keeps clear of the legend or the trends panel under it: its band ends above
   * the one it would cover, and the list centres in what is left (scrolling if it must). The list
   * glides there and back as they open and close, the curves following it; a new list starts there.
   */
  private fitConnectionsToOverlays(): void {
    const root = this.shadowRoot;
    const panel = root?.querySelector<HTMLElement>('.connections-panel');
    const stage = root?.querySelector<HTMLElement>('.network-stage');
    if (!panel || !stage) {
      this._fittedPanel = null;
      return;
    }
    const base = stage.getBoundingClientRect();
    const band = panel.getBoundingClientRect();
    let bottom = LIST_BAND_EDGE;
    for (const element of root!.querySelectorAll<HTMLElement>('.graph-legend, .trends-dock')) {
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height || box.right <= band.left || box.left >= band.right) continue;
      bottom = Math.max(bottom, base.bottom - box.top + LIST_OVERLAY_GAP);
    }
    bottom = Math.round(Math.min(bottom, Math.max(LIST_BAND_EDGE, base.height - LIST_BAND_EDGE - LIST_BAND_MIN)));
    const fresh = panel !== this._fittedPanel;
    if (!fresh && bottom === this._panelBottom) return;
    this._fittedPanel = panel;
    this._panelBottom = bottom;
    this.glideConnections(panel, bottom, !fresh);
  }

  /** Fades the connections list's foot while rows are hidden below, and its head once scrolled. */
  private markMoreConnections(): void {
    const list = this.shadowRoot?.querySelector<HTMLElement>('.connections-scroll');
    if (!list) return;
    list.toggleAttribute('data-more', list.scrollTop + list.clientHeight < list.scrollHeight - 1);
    list.toggleAttribute('data-scrolled', list.scrollTop > 0);
  }

  /**
   * Moves the list's band to end `bottom` above the stage's foot, eased; the curves are drawn in the
   * same frame as each step, so they never trail the list. At once for a new list, or with motion off.
   */
  private glideConnections(panel: HTMLElement, bottom: number, glide: boolean): void {
    cancelAnimationFrame(this._glideRaf);
    const from = parseFloat(panel.style.bottom) || LIST_BAND_EDGE;
    const { enabled, speed } = motionSettings();
    const place = (value: number): void => {
      panel.style.bottom = `${value}px`;
      this.markMoreConnections();
      this.scheduleFan();
    };
    if (!glide || !enabled || from === bottom) {
      place(bottom);
      return;
    }
    const duration = LIST_GLIDE_MS / speed;
    const start = performance.now();
    const step = (now: number): void => {
      const t = Math.min(1, Math.max(0, now - start) / duration);
      place(from + (bottom - from) * (1 - (1 - t) ** 3));
      if (t < 1) this._glideRaf = requestAnimationFrame(step);
    };
    this._glideRaf = requestAnimationFrame(step);
  }

  /** Measured after the paint: the widths of the topic list and the legend change with their content. */
  private fitTopics(): void {
    const root = this.shadowRoot;
    const raised = topicsCrowdLegend(
      root?.querySelector<HTMLElement>('.network-stage')?.clientWidth ?? 0,
      root?.querySelector<HTMLElement>('.trends-dock')?.offsetWidth ?? 0,
      root?.querySelector<HTMLElement>('.graph-legend')?.offsetWidth ?? 0,
    );
    if (raised !== this._trendsRaised) this._trendsRaised = raised;
  }

  private readonly _onDocumentClick = (event: MouseEvent): void => {
    const path = event.composedPath();
    if (this._openPicker) {
      const picker = this.shadowRoot?.querySelector(`[data-picker="${this._openPicker}"]`);
      if (!picker || !path.includes(picker)) this._openPicker = null;
    }
    if (!this._trendsOpen) return;
    const inline = this.shadowRoot?.querySelector('.trends-inline');
    if (inline && !path.includes(inline)) this._trendsOpen = false;
  };

  private readonly menuPicker: MenuPickerSlot = (id, label, value, options, onPick) =>
    renderMenuPicker({
      id,
      label,
      value,
      options,
      open: this._openPicker === id,
      onToggle: () => {
        this._openPicker = this._openPicker === id ? null : id;
      },
      onPick: (picked) => {
        this._openPicker = null;
        onPick(picked);
      },
      onClose: () => {
        this._openPicker = null;
      },
    });

  /** Set before the paint, so the first frame of the move is clipped too. */
  private clipTopicsWhileMoving(): void {
    this._trendsMoving = true;
    window.clearTimeout(this._trendsTimer);
    this._trendsTimer = window.setTimeout(() => {
      this._trendsMoving = false;
    }, TRENDS_MOTION_MS + 40);
  }

  private connectionsShown(): boolean {
    return this.showConnections && !!this._activeNodeId && this._view === 'network' && !this._focusId;
  }

  /** Places the list for a newly selected node, once its graph has been drawn. */
  private schedulePlaceConnections(): void {
    if (!this.connectionsShown()) {
      // The list turned off: the graph glides back from its slide, unless the viewer moved it. A
      // cleared selection leaves the slide, as the next one shows the list there again; so do the
      // heatmap and the focus view, where the graph is hidden.
      const placed = this._connectionsPlacedFor !== null;
      this._connectionsPlacedFor = null;
      cancelAnimationFrame(this._placeRaf);
      const root = this.chartRoot();
      if (placed && root && !this.showConnections) returnNetworkGraphHome(root);
      return;
    }
    if (this._connectionsPlacedFor === this._activeNodeId) return;
    cancelAnimationFrame(this._placeRaf);
    // After the frame that draws the graph, so the node is where it will be seen.
    this._placeRaf = requestAnimationFrame(() => void this.placeConnections());
  }

  /** The side of the stage away from the node, for the connections list; null before it is drawn. */
  private connectionsSideFor(id: string): 'left' | 'right' | null {
    const root = this.chartRoot();
    const base = this.shadowRoot?.querySelector('.network-stage')?.getBoundingClientRect();
    const box = root ? networkNodeElement(root, id)?.getBoundingClientRect() : undefined;
    if (!base?.width || !box?.width) return null;
    return box.left + box.width / 2 - base.left > base.width / 2 ? 'left' : 'right';
  }

  /**
   * The list goes on the side of the stage away from the selected node. The graph then slides
   * away from the list until the nodes and names beside it clear it, as far as the room on the
   * other side of the stage allows; the selected node always clears it, if the stage is wide enough.
   */
  private async placeConnections(): Promise<void> {
    const root = this.chartRoot();
    const stage = this.shadowRoot?.querySelector('.network-stage');
    const id = this._activeNodeId;
    if (!root || !stage || !id || !this.connectionsShown()) return;
    const node = networkNodeElement(root, id);
    if (!node) return;
    this._connectionsPlacedFor = id;
    const base = stage.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    const side = this.connectionsSideFor(id);
    if (!side) return;
    this._connectionsSide = side;
    await this.updateComplete;

    const list = this.shadowRoot?.querySelector('.connections-box')?.getBoundingClientRect();
    // Horizontally, the list's padded edge: the rings round its dots reach into that padding.
    const rings = this.shadowRoot?.querySelector('.connections-scroll')?.getBoundingClientRect();
    if (!list || !rings) return;
    const tag = networkNodeTagElement(root, id)?.getBoundingClientRect();
    const right = Math.max(box.right, tag?.right ?? 0);
    const top = Math.min(box.top, tag?.top ?? box.top);
    const bottom = Math.max(box.bottom, tag?.bottom ?? box.bottom);
    const besideList = bottom >= list.top && top <= list.bottom;
    // Everything drawn, the selected tag included; only what shares the list's height can sit under it.
    const boxes = [...networkNodeBoxes(root), box, ...(tag?.width ? [tag] : [])];
    const beside = boxes.filter((item) => item.bottom >= list.top && item.top <= list.bottom);
    if (!beside.length) return;
    let dx = 0;
    if (this._connectionsSide === 'right') {
      // Leftward until what sits beside the list clears it, as far as the stage's left edge allows…
      const needed = rings.left - LIST_CLEARANCE - Math.max(...beside.map((item) => item.right));
      const room = Math.min(0, base.left + STAGE_MARGIN - Math.min(...boxes.map((item) => item.left)));
      if (needed < 0) dx = Math.max(needed, room);
      // …and always until the selected tag clears it, but never the node off the stage.
      const forNode = rings.left - LIST_CLEARANCE - right;
      if (besideList && forNode < dx) dx = Math.max(forNode, base.left + STAGE_MARGIN - box.left);
    } else {
      const needed = rings.right + LIST_CLEARANCE - Math.min(...beside.map((item) => item.left));
      const room = Math.max(0, base.right - STAGE_MARGIN - Math.max(...boxes.map((item) => item.right)));
      if (needed > 0) dx = Math.min(needed, room);
      const forNode = rings.right + LIST_CLEARANCE - box.left;
      if (besideList && forNode > dx) dx = Math.min(forNode, base.right - STAGE_MARGIN - box.right);
    }
    // The slide is part of how the graph opens: no reset button for it.
    if (dx * (this._connectionsSide === 'right' ? -1 : 1) > 0) panNetworkGraph(root, dx, 0, true);
  }

  /**
   * Dotted curves from the selected node to the panel, drawn when something moved: at once, in
   * the same frame as the list and the graph, so they never show the last selection or lag a slide.
   */
  private scheduleFan(): void {
    cancelAnimationFrame(this._fanRaf);
    if (!this.showConnections || !this._activeNodeId || this._view !== 'network' || this._focusId) return;
    this.drawFan();
  }

  private drawFan(): void {
    const root = this.chartRoot();
    const stage = this.shadowRoot?.querySelector('.network-stage');
    const id = this._activeNodeId;
    if (!root || !stage || !id) return;
    const nodeElement = networkNodeElement(root, id);
    if (!nodeElement) return;
    const base = stage.getBoundingClientRect();
    const box = nodeElement.getBoundingClientRect();
    const tag = networkNodeTagElement(root, id)?.getBoundingClientRect();
    const list = this.shadowRoot?.querySelector<HTMLElement>('.connections-scroll');
    const ends = [...(this.shadowRoot?.querySelectorAll<SVGPathElement>('.fan-path') ?? [])].flatMap((path) => {
      const dot = this.shadowRoot?.querySelector(`[data-dot="${path.dataset.target}"]`);
      if (!dot) return [];
      const target = dot.getBoundingClientRect();
      const y = target.top + target.height / 2;
      // A row the list scrolled out of sight, or fades at its ends, takes its curve with it.
      path.style.opacity = String(list ? listShowing(list, y) : 1);
      return [{ path, x: target.left + target.width / 2, y }];
    });
    if (!ends.length) return;
    // The name tag sits right of the node: the curves leave from its far edge, clear of the
    // name, unless the list's dots are left of the node, where they leave from the node itself.
    const dotsX = ends.reduce((sum, end) => sum + end.x, 0) / ends.length;
    const listLeft = dotsX < box.left + box.width / 2;
    const side = listLeft ? -1 : 1;
    const edge = listLeft ? box.left : Math.max(box.right, tag?.right ?? 0);
    const x0 = edge + side * FAN_GAP - base.left;
    const y0 = box.top + box.height / 2 - base.top;
    ends.forEach(({ path, x, y }) => {
      const x1 = x - base.left;
      const y1 = y - base.top;
      const bend = side * Math.max(side * (x1 - x0) * 0.55, 24);
      path.setAttribute('d', `M${x0} ${y0} C${x0 + bend} ${y0} ${x1 - bend} ${y1} ${x1} ${y1}`);
    });
  }

  /** Nodes of the selected topic: of its type, listing it, or the topic itself. */
  private topicNodeIds(): Set<string> | null {
    const name = this._topicName;
    if (!name) return null;
    const model = this.model();
    if (!getNetworkTopics(model).some((topic) => topic.name === name)) return null;
    return new Set(model.nodes.filter((node) => inTopic(node, name)).map((node) => node.id));
  }

  private selectNode(id: string | null): void {
    this._activeNodeId = id;
    this._hiddenSelection = null;
    const root = this.chartRoot();
    // The list is drawn again for the new selection: nothing stays pointed at.
    this.pointAtNode(null);
    this.markConnectionRow(null);
    if (root) setNetworkGraphActive(root, id);
    const heatmap = this.heatmapRoot();
    if (heatmap) setHeatmapSelectedRow(heatmap, id);
  }

  /**
   * Legend / tooltip are Lit chrome. Toggling them must not re-settle the force
   * layout (same class of rule as filter/resize staying in place).
   */
  private shouldRedraw(changed: PropertyValues): boolean {
    if (!chartPropsChanged(changed)) return false;
    for (const key of changed.keys()) {
      if (typeof key !== 'string' || key.startsWith('_')) continue;
      if (key === 'showLegend' || key === 'showTooltip' || key === 'showConnections') continue;
      if (key === 'selectedLabel') continue;
      return true;
    }
    return false;
  }

  protected override onThemeChange(): void {
    const root = this.chartRoot();
    if (root) {
      this.withSeriesMode(() => setNetworkGraphColors(root, this.themeMode(), this.model().nodes));
    }
    this.requestUpdate();
    if (root?.childElementCount && readThemeFromElement(this).fontFamily !== this._drawnFont) {
      this._graphStale = true;
      this.scheduleDraw();
    } else if (this._view === 'heatmap') {
      this.scheduleDraw();
    }
  }

  private scheduleDraw(): void {
    cancelAnimationFrame(this._raf);
    this._raf = requestAnimationFrame(() => this.draw());
  }

  /**
   * A resize only re-frames the settled layout — re-running the force ticks
   * would reshuffle the graph every time the chat pane changes width.
   */
  private scheduleResize(): void {
    cancelAnimationFrame(this._resizeRaf);
    this._resizeRaf = requestAnimationFrame(() => {
      this.measureLayout();
      const root = this.chartRoot();
      if (!root) return;
      if (this._view === 'heatmap' || !resizeNetworkGraph(root, root.clientWidth, root.clientHeight)) {
        this.draw();
      }
      this.drawFocus();
      this.drawMetricCharts();
      this.scheduleFan();
    });
  }

  private measureLayout(): void {
    const layout = this.shadowRoot?.querySelector<HTMLElement>('.network-layout');
    const stage = this.shadowRoot?.querySelector<HTMLElement>('.network-stage');
    const toggle = this.shadowRoot?.querySelector<HTMLElement>('.view-toggle');
    if (layout) this._layoutWidth = layout.clientWidth;
    if (stage) this._stageHeight = stage.clientHeight;
    if (toggle?.offsetWidth) {
      this._toggleWidth = toggle.offsetWidth;
      this._toggleHeight = toggle.offsetHeight;
    }
  }

  private chartRoot(): HTMLElement | null {
    return (this.shadowRoot?.querySelector('.chart-root') as HTMLElement | null) ?? null;
  }

  private model(): NetworkGraphModel {
    const mode = this.themeMode();
    const styleId = this.styleId();
    if (!this._model || this._modelMode !== mode || this._modelStyle !== styleId) {
      this._model = this.withSeriesMode(() =>
        normalizeNetworkGraphData(
          parseJsonAttr<NetworkGraphInput | null>(this.dataJson, null),
        ),
      );
      this._modelMode = mode;
      this._modelStyle = styleId;
    }
    return this._model;
  }

  private shownGraph(): ShownGraph {
    const model = this.model();
    const cached = this._shown;
    const hidden = this._hiddenTypes;
    if (
      cached?.model === model &&
      cached.range === this._range &&
      cached.hiddenTypes === hidden &&
      cached.date === this._date
    ) {
      return cached;
    }
    const inRange = visibleNodeIds(model, this._range);
    const dated = this._date == null ? model : filterGraphByDate(model, this._date);
    const nodes = dated.nodes.filter(
      (node) => (!inRange || inRange.has(node.id)) && !(node.type && hidden.has(node.type)),
    );
    const ids = new Set(nodes.map((node) => node.id));
    const links = dated.links.filter((link) => ids.has(link.source) && ids.has(link.target));
    const filtered = nodes.length < model.nodes.length || links.length < model.links.length;
    this._shown = {
      model,
      range: this._range,
      hiddenTypes: hidden,
      date: this._date,
      nodes,
      links,
      visibleIds: filtered ? ids : null,
      visibleLinkIds: filtered ? new Set(links.map((link) => link.id)) : null,
    };
    return this._shown;
  }

  /** The graph keeps its layout: the legend and the timeline only hide parts of it. */
  private applyFilters(): void {
    const root = this.chartRoot();
    if (!root) return;
    const shown = this.shownGraph();
    this.holdSelection(new Set(shown.nodes.map((node) => node.id)));
    const { visibleIds, visibleLinkIds } = shown;
    const updated = updateNetworkGraphVisibility(root, visibleIds, visibleLinkIds);
    if (!updated || this._view === 'heatmap') this.scheduleDraw();
  }

  private openFocus(id: string): void {
    this._focusId = id;
    this._detailId = null;
    this._detailsShownForPick = false;
    this.closeAllTooltips();
    // A node that is a topic shows its own figures.
    if (getNetworkTopics(this.model()).some((topic) => topic.name === id)) this._topicName = id;
  }

  private closeFocus(): void {
    this._focusId = null;
    this._detailId = null;
    this._detailsShownForPick = false;
    this.closeAllTooltips();
  }

  private heatmapRoot(): HTMLElement | null {
    return (this.shadowRoot?.querySelector('.heatmap-root') as HTMLElement | null) ?? null;
  }

  /**
   * The legend filters the heatmap too, so it stays over it, clear of the heatmap's scrollbars: room
   * under the rows, as tall as the legend reaches up, lets the last rows scroll clear of it. In the
   * network view it keeps its own place.
   */
  private fitHeatmapToLegend(): void {
    const heatmap = this.heatmapRoot();
    const legend = this.shadowRoot?.querySelector<HTMLElement>('.graph-legend');
    const stage = this.shadowRoot?.querySelector<HTMLElement>('.network-stage');
    if (!heatmap || this._view !== 'heatmap') {
      legend?.style.removeProperty('right');
      legend?.style.removeProperty('bottom');
      return;
    }
    if (legend && stage) {
      // Twice: the room set below can bring or take away a scrollbar.
      for (let pass = 0; pass < 2; pass += 1) {
        const box = heatmap.getBoundingClientRect();
        const outer = stage.getBoundingClientRect();
        const scrollY = heatmap.offsetWidth - heatmap.clientWidth;
        const scrollX = heatmap.offsetHeight - heatmap.clientHeight;
        const viewRight = box.left + heatmap.clientLeft + heatmap.clientWidth;
        const viewBottom = box.top + heatmap.clientTop + heatmap.clientHeight;
        if (scrollY > 0) legend.style.right = `${Math.ceil(outer.right - viewRight + LEGEND_CLEARANCE)}px`;
        else legend.style.removeProperty('right');
        if (scrollX > 0) legend.style.bottom = `${Math.ceil(outer.bottom - viewBottom + LEGEND_CLEARANCE)}px`;
        else legend.style.removeProperty('bottom');
        const room = Math.max(0, Math.ceil(viewBottom - legend.getBoundingClientRect().top + LEGEND_CLEARANCE));
        heatmap.style.setProperty('--legend-room', `${room}px`);
      }
    }
    this.syncHeatmapFade();
  }

  /** The fade hints at rows below: it goes once the last row is in view, or when every row fits. */
  private syncHeatmapFade(): void {
    const root = this.heatmapRoot();
    const fade = this.shadowRoot?.querySelector<HTMLElement>('.heatmap-fade');
    if (!root || !fade) return;
    fade.toggleAttribute('data-end', root.scrollTop + root.clientHeight >= root.scrollHeight - 1);
  }

  private setView(view: NetworkView): void {
    if (view === this._view) return;
    this._view = view;
    this.closeAllTooltips();
    this.scheduleDraw();
  }

  private drawHeatmap(root: HTMLElement, model: NetworkGraphModel): void {
    const { ids, labels, colors, values } = buildNetworkHeatmap(this.shownGraph());
    const words = model.labels;
    // What a cell and a total hold, from the data when it says.
    const cellTitle = words?.linkValue ? upperFirst(words.linkValue) : 'Value';
    const totalTitle = words?.linkValue ? `Total ${words.linkValue}` : TOTALS_TITLE;
    const toggle = this.shadowRoot?.querySelector('.view-toggle') as HTMLElement | null;
    const labelOf = (id: string): string => labels[ids.indexOf(id)] ?? id;
    let tip: ChartTooltipContent | null = null;
    const showTip = (event: MouseEvent, content: ChartTooltipContent): void => {
      if (!this.showTooltip) return;
      tip = content;
      this.openTooltip(event, content);
    };
    const showTotal = (event: MouseEvent, id: string, total: number): void =>
      showTip(event, {
        rows: [
          { label: 'Node', value: labelOf(id) },
          { label: totalTitle, value: formatNodeValue(total) },
        ],
      });

    renderHeatmapGrid(root, {
      rows: ids,
      columns: ids,
      rowLabels: labels,
      columnLabels: labels,
      rowColors: colors,
      values,
      width: root.clientWidth || 400,
      height: root.clientHeight || 300,
      idPrefix: this._chartId,
      themeMode: this.themeMode(),
      fontFamily: readThemeFromElement(this).fontFamily,
      hoverable: this.showTooltip,
      title: words?.heatmapTitle ?? HEATMAP_TITLE,
      // Each linked pair has two cells, one on each side of the diagonal.
      subtitle: words?.heatmapSubtitle ?? `${ids.length} nodes · ${values.size / 2} links`,
      rowTotalsTitle: totalTitle,
      columnTotalsTitle: totalTitle,
      fillHeight: true,
      fillBottomRoom: HEATMAP_BOTTOM_ROOM,
      cornerInset: toggle
        ? {
            width: toggle.offsetLeft - HEATMAP_PADDING_X + toggle.offsetWidth + TOGGLE_GAP,
            height: toggle.offsetTop - HEATMAP_PADDING_TOP + toggle.offsetHeight + TOGGLE_GAP,
          }
        : undefined,
      reveal: !this._heatmapRevealed,
      selectedRow: this._activeNodeId,
      onRowClick: (row) => this.selectNode(this._activeNodeId === row ? null : row),
      onCellEnter: (event, { row, column, value }) =>
        showTip(event, {
          rows: [
            { label: 'From', value: labelOf(row) },
            { label: 'To', value: labelOf(column) },
            { label: cellTitle, value: formatNodeValue(value) },
          ],
        }),
      onRowEnter: (event, { row, total }) => showTotal(event, row, total),
      onColumnEnter: (event, { column, total }) => showTotal(event, column, total),
      onPointerMove: (event) => {
        if (tip) this.openTooltip(event, tip);
      },
      onPointerLeave: this.showTooltip ? () => this.closeTooltip() : undefined,
    });
    this._heatmapRevealed = true;
  }

  private draw(): void {
    const root = this.chartRoot();
    if (!root) return;

    const model = this.model();
    this._empty = model.nodes.length === 0;
    this._ranges = legendRanges(model.breakpoints);

    if (this._empty) {
      stopNetworkGraph(root);
      root.replaceChildren();
      this.heatmapRoot()?.replaceChildren();
      return;
    }

    if (this._view === 'heatmap') {
      const heatmap = this.heatmapRoot();
      if (heatmap) this.withSeriesMode(() => this.drawHeatmap(heatmap, model));
      this.syncHeatmapFade();
      if (root.childElementCount) return;
    } else if (root.childElementCount && !this._graphStale) {
      // Coming back from the heatmap: the settled layout is still there.
      return;
    }
    this._graphStale = false;
    this._drawnFont = readThemeFromElement(this).fontFamily;

    const { visibleIds, visibleLinkIds } = this.shownGraph();
    // A new graph opens as laid out.
    this._viewChanged = false;
    const snap = this.motion.before(root);
    this.withSeriesMode(() =>
      renderNetworkGraph(root, {
        model,
        visibleIds,
        visibleLinkIds,
        themeMode: this.themeMode(),
        fontFamily: readThemeFromElement(this).fontFamily,
        activeNodeId: this._activeNodeId,
        topicIds: this.topicNodeIds(),
        wheelZoom: this.wheelZoom,
        onSelect: (id) => {
          this._activeNodeId = id;
          this._hiddenSelection = null;
          this.markConnectionRow(null);
        },
        onOpenFocus: (id) => this.openFocus(id),
        onMove: () => this.scheduleFan(),
        onHover: (id) => this.markConnectionRow(id),
        // The view is back where it opened: the graph slides clear of the connections list again.
        onResetView: () => {
          this._connectionsPlacedFor = null;
          this.schedulePlaceConnections();
        },
        onChanged: (changed) => {
          this._viewChanged = changed;
        },
        selectedLabel: this._selectedLabel,
        // The viewer's choice holds for later selections, and for a redraw of the graph.
        onSelectedLabelChange: (mode) => {
          this._selectedLabel = mode;
        },
      }),
    );
    this.motion.after(root, snap);
  }

  private drawFocus(): void {
    const canvas = this.shadowRoot?.querySelector<HTMLElement>('.focus-canvas');
    if (!canvas) return;
    const { nodes, links } = this.shownGraph();
    const node = nodes.find((item) => item.id === this._focusId);
    if (!node) return;
    const mode = this.themeMode();
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    // The details open under a narrow view leave it short: the arc headings go, not to be cut.
    const arcTitles = !(this._layoutWidth > 0 && this._layoutWidth < COMPACT_WIDTH && this._detailsOpen);
    const key = [node.id, width, height, mode, this.styleId(), nodes.length, links.length, arcTitles].join('|');
    if (canvas.dataset.drawn === key) {
      setFocusViewSelection(canvas, this._detailId);
      setFocusViewTopic(canvas, this.topicNodeIds());
      return;
    }
    canvas.dataset.drawn = key;
    const { onAxisLabelHover, onAxisLabelLeave } = this.axisLabelHandlers();
    this.withSeriesMode(() => renderFocusView(canvas, {
      node,
      nodes,
      links,
      width,
      height,
      themeMode: mode,
      selectedId: this._detailId,
      topicIds: this.topicNodeIds(),
      arcTitles,
      measure: createTextMeasure(readThemeFromElement(this).fontFamily),
      onSelect: (id) => {
        this._detailId = id;
        // The first pick unfolds the details under a narrow view, so its card shows; only once.
        if (id && !this._detailsShownForPick) {
          this._detailsShownForPick = true;
          if (this._layoutWidth > 0 && this._layoutWidth < COMPACT_WIDTH) this._detailsOpen = true;
        }
      },
      onOpen: (id) => {
        this.openFocus(id);
        this.selectNode(id);
      },
      onClose: () => this.closeFocus(),
      onLabelHover: this.showTooltip ? onAxisLabelHover : undefined,
      onLabelLeave: this.showTooltip ? onAxisLabelLeave : undefined,
    }));
  }

  private readonly metricChart: MetricChartSlot = (key, series, metric, height) => {
    if (series.length < 2) return nothing;
    const chartHeight = height ?? METRIC_CHART_HEIGHT;
    this._charts.set(key, {
      series,
      height: chartHeight,
      label: metric?.label,
      unit: metric?.unit,
    });
    return html`<div class="metric-chart" data-chart=${key} style="height:${chartHeight}px"></div>`;
  };

  private drawMetricCharts(): void {
    const mode = this.themeMode();
    this.shadowRoot?.querySelectorAll<HTMLElement>('.metric-chart').forEach((box) => {
      const spec = this._charts.get(box.dataset.chart ?? '');
      if (!spec) return;
      const { series, label, unit } = spec;
      const fold = box.closest<HTMLElement>('.compact-body');
      const height = fold
        ? Math.max(MIN_FOLDED_CHART_HEIGHT, Math.min(spec.height, fold.clientHeight - FOLDED_CHART_ROOM))
        : spec.height;
      box.style.height = `${height}px`;
      const width = box.clientWidth;
      const key = [
        label,
        width,
        height,
        mode,
        this.styleId(),
        series.map((point) => `${point.time}:${point.value}`).join(),
      ].join('|');
      if (box.dataset.drawn === key) return;
      box.dataset.drawn = key;
      this.withSeriesMode(() => renderMetricChart(box, {
        series,
        width,
        height,
        themeMode: mode,
        idPrefix: `${this._chartId}-${box.dataset.chart}`,
        label,
        onPointHover: (point, event) => {
          if (!this.showTooltip) return;
          this.openTooltip(event, {
            title: `${label ? `${label}: ` : ''}${formatMetricValue(point.value, unit)}`,
            body: formatPointDate(point.time),
            rows: [],
          });
        },
        onPointLeave: () => this.closeTooltip(),
      }));
    });
  }

  private setRange(edge: 'leftSlider' | 'rightSlider', raw: number): void {
    const next = slideThumb(this._range, edge, raw, this._ranges.length);
    if (next.leftSlider === this._range.leftSlider && next.rightSlider === this._range.rightSlider) {
      return;
    }
    this._range = next;
    this.applyFilters();
  }

  /**
   * A filter that hides the selected node puts its selection aside; one that shows it again, with
   * nothing picked meanwhile, brings it back with its tag, links and connections list.
   */
  private holdSelection(shownIds: ReadonlySet<string>): void {
    const active = this._activeNodeId;
    const held = this._hiddenSelection;
    if (active && !shownIds.has(active)) {
      this.selectNode(null);
      this._hiddenSelection = active;
    } else if (!active && held && shownIds.has(held)) {
      this.selectNode(held);
    }
  }

  /** Checks or unchecks a node type in the legend. */
  private toggleType(name: string): void {
    const next = new Set(this._hiddenTypes);
    if (!next.delete(name)) next.add(name);
    this._hiddenTypes = next;
    this.applyFilters();
  }

  private setDate(time: number): void {
    if (time === this._date) return;
    this._date = time;
    this.applyFilters();
  }

  private startThumbDrag(edge: 'leftSlider' | 'rightSlider', e: PointerEvent): void {
    const thumb = e.currentTarget;
    if (!(thumb instanceof HTMLElement)) return;
    const track = thumb.parentElement;
    if (!track) return;
    e.preventDefault();
    e.stopPropagation();
    thumb.setPointerCapture(e.pointerId);
    this.stopLegendDrag();

    const move = (ev: PointerEvent) => {
      const index = sliderIndexFromPointer(
        ev.clientX,
        track.getBoundingClientRect(),
        this._ranges.length,
      );
      this.setRange(edge, index);
    };
    const up = (ev: PointerEvent) => {
      if (thumb.hasPointerCapture(ev.pointerId)) thumb.releasePointerCapture(ev.pointerId);
      this.stopLegendDrag();
    };
    thumb.addEventListener('pointermove', move);
    thumb.addEventListener('pointerup', up);
    thumb.addEventListener('pointercancel', up);
    this._legendDrag = { thumb, move, up };
    move(e);
  }

  private stopLegendDrag(): void {
    const drag = this._legendDrag;
    if (!drag) return;
    drag.thumb.removeEventListener('pointermove', drag.move);
    drag.thumb.removeEventListener('pointerup', drag.up);
    drag.thumb.removeEventListener('pointercancel', drag.up);
    this._legendDrag = undefined;
  }

  private legendTypes(model: NetworkGraphModel): Array<{ name: string; color: string }> {
    const colors = new Map<string, string>();
    for (const node of model.nodes) {
      if (node.type && !colors.has(node.type)) {
        colors.set(node.type, nodeColor(node, this.themeMode()));
      }
    }
    return Array.from(colors, ([name, color]) => ({ name, color }));
  }

  private renderLegend(compact: boolean) {
    if (!this.showLegend || this._empty) return nothing;
    const { leftSlider, rightSlider } = this._range;
    const last = this._ranges.length;
    const { onAxisLabelHover, onAxisLabelLeave } = this.axisLabelHandlers();
    const model = this.model();
    const sizeLabel = model.labels?.nodeValue;
    const sized = last >= 2;
    // Node types and their colours: with a checkbox each when there are several to pick from;
    // a single type is listed only when the data names its words.
    const allTypes = this.legendTypes(model);
    const pickTypes = allTypes.length > 1;
    const types = pickTypes || model.labels ? allTypes : [];
    if (!sized && !types.length) return nothing;

    // Each section folds on its own. Alone, the size filter goes under the title "Legend".
    // Under the types, it shows once they are open, and opens with them the first time; folding the
    // types with their arrow leaves it as it is, and it stays shown while it is open.
    // The "Legend" title (not its arrow) folds the whole legend to its header and opens it again as
    // it was; shut, the arrow opens it again too. Folded already, the title opens it, as its arrow does.
    const shut = this._legendShut;
    const reopen = (): void => {
      this._legendShut = false;
    };
    let onTitle = (): void => {
      this._legendShut = !shut;
    };
    const section = (
      kind: 'types' | 'size',
      title: string,
      open: boolean,
      toggle: () => void,
      body: () => unknown,
    ) => html`<section class="legend-section" data-section=${kind}>
      <div class="legend-panel-header">
        ${kind === 'types' || !types.length
          ? html`<button
              type="button"
              class="legend-kicker legend-title"
              aria-expanded=${legendShown}
              aria-label=${legendShown ? 'Hide legend' : 'Show legend'}
              @click=${onTitle}
            >${title}</button>`
          : html`<p class="legend-kicker">${title}</p>`}
        <button
          type="button"
          class="legend-chevron"
          aria-expanded=${open}
          aria-label=${`${open ? 'Collapse' : 'Expand'} ${title.toLowerCase()}`}
          @click=${toggle}
        ></button>
      </div>
      ${open ? html`<div class="legend-layers">${body()}</div>` : nothing}
    </section>`;
    const sizeTitle = types.length ? `Node size${sizeLabel ? `: ${sizeLabel}` : ''}` : 'Legend';

    const sizeOpen = !shut && (this._sizeOpen ?? (types.length > 0 && this._legendOpen));
    const typesOpen = !shut && this._legendOpen;
    const legendShown = typesOpen || sizeOpen;
    if (!shut && !legendShown) {
      onTitle = types.length
        ? () => {
            this._legendOpen = true;
          }
        : () => {
            this._sizeOpen = true;
          };
    }

    return html`
      <div
        class="graph-legend"
        part="legend"
        data-m="rise"
        data-m-d="240"
        ?data-compact=${compact && !typesOpen && !sizeOpen}
        ?data-tall=${compact && this._detailsOpen}
      >
        ${types.length
          ? section(
              'types',
              'Legend',
              typesOpen,
              shut
                ? reopen
                : () => {
                    // The arrow folds the types only: the size section stays as it is shown.
                    if (this._legendOpen && this._sizeOpen === undefined) this._sizeOpen = sizeOpen;
                    this._legendOpen = !this._legendOpen;
                  },
              () => html`<div class="legend-types" aria-label="Node types">
                ${types.map((type) => {
                  const shown = !this._hiddenTypes.has(type.name);
                  const row = html`<span class="legend-type-dot" style="background:${type.color}"></span>
                    <span class="legend-type-name">${type.name}</span>`;
                  return pickTypes
                    ? html`<label class="legend-type legend-check" ?data-hidden=${!shown}>
                        <input type="checkbox" .checked=${shown} @change=${() => this.toggleType(type.name)} />
                        ${row}
                      </label>`
                    : html`<div class="legend-type">${row}</div>`;
                })}
              </div>`,
            )
          : nothing}
        ${sized && (!types.length || typesOpen || sizeOpen)
          ? section(
              'size',
              sizeTitle,
              sizeOpen,
              shut
                ? reopen
                : () => {
                    this._sizeOpen = !sizeOpen;
                  },
              () => html`${!types.length && sizeLabel
                  ? html`<p class="legend-caption">Node size: ${sizeLabel}</p>`
                  : nothing}
            <div class="legend-layer">
              <div class="legend-details">
                <div class="legend-scale" data-kind="bubbles">
                  <div class="legend-colors" data-qualitative>
                    <div class="legend-range">
                      <div
                        class="legend-range-track"
                        style="left:${rangeTrackOffset('left', leftSlider, last)}"
                      >
                        <button
                          type="button"
                          class="legend-thumb"
                          aria-label="Smallest node size shown"
                          style="left:${thumbTrackPercent(leftSlider, last)}"
                          @pointerdown=${(e: PointerEvent) => this.startThumbDrag('leftSlider', e)}
                        ></button>
                      </div>
                      <div
                        class="legend-range-track"
                        style="right:${rangeTrackOffset('right', rightSlider, last)}"
                      >
                        <button
                          type="button"
                          class="legend-thumb"
                          aria-label="Largest node size shown"
                          style="left:${thumbTrackPercent(rightSlider, last)}"
                          @pointerdown=${(e: PointerEvent) => this.startThumbDrag('rightSlider', e)}
                        ></button>
                      </div>
                    </div>
                    <div class="legend-buckets">
                      ${this._ranges.map((_range, index) => {
                        const muted = !(leftSlider <= index && index < rightSlider);
                        const bubble = LEGEND_BUBBLE_SIZES[index] ?? 12;
                        const inner = bubble - 15 > 0 ? bubble - 15 : 0;
                        return html`<span
                          class="legend-bucket"
                          ?data-bubble=${true}
                          ?data-inner=${inner > 0}
                          ?data-qualitative=${true}
                          ?data-muted=${muted}
                          style="--bubble-size:${bubble}px;--inner-size:${inner}px"
                        ></span>`;
                      })}
                    </div>
                  </div>
                  <div class="legend-values">
                    ${this._ranges.map(
                      (range) => html`<span
                        class="legend-value"
                        @mouseenter=${this.showTooltip
                          ? (e: MouseEvent) => onAxisLabelHover?.(formatNodeValue(range.start), e)
                          : undefined}
                        @mouseleave=${this.showTooltip ? onAxisLabelLeave : undefined}
                        >${formatLegendValue(
                          range.start,
                          model.nodes.every(
                            (node) => node.value == null || Number.isInteger(node.value),
                          ),
                        )}</span
                      >`,
                    )}
                  </div>
                </div>
              </div>
            </div>`,
            )
          : nothing}
      </div>
    `;
  }

  /** Series and status colours; the rest of the panels reads the `--ui9000-*` tokens. */
  private stageStyle(): string {
    const mode = this.themeMode();
    const { up, down } = trendColors(mode);
    const { accent, topicUnmatched } = this.withSeriesMode(() => graphThemeColors(mode));
    return `--graph-accent:${accent};--panel-up:${up};--panel-down:${down};--topic-unmatched:${topicUnmatched}`;
  }

  private renderZoomControls() {
    const zoomBy = (factor: number): void => {
      const root = this.chartRoot();
      if (root) zoomNetworkGraph(root, factor);
    };
    const toggleConnections = (event: Event): void => {
      this.showConnections = (event.target as HTMLInputElement).checked;
    };
    const reset = (): void => {
      const root = this.chartRoot();
      if (!root) return;
      resetNetworkGraph(root);
      // It slides away as the reset starts, not once the graph is back.
      this._viewChanged = false;
    };
    return html`<div class="zoom-controls">
      ${this._activeNodeId
        ? html`<label
            class="connections-toggle legend-check"
            ?data-icon=${this._connectionsIconOnly}
            title=${this._connectionsIconOnly ? CONNECTIONS_TOGGLE_LABEL : nothing}
          >
            <input type="checkbox" .checked=${this.showConnections} @change=${toggleConnections} />
            ${this._connectionsIconOnly
              ? html`<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path
                    d="M5 3.5h7.5M5 7h7.5M5 10.5h7.5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                  <circle cx="2" cy="3.5" r="1" fill="currentColor" />
                  <circle cx="2" cy="7" r="1" fill="currentColor" />
                  <circle cx="2" cy="10.5" r="1" fill="currentColor" />
                </svg>`
              : nothing}
            <span class="connections-toggle-text" ?data-hidden=${this._connectionsIconOnly}>
              ${CONNECTIONS_TOGGLE_LABEL}
            </span>
          </label>`
        : nothing}
      <!-- Always there, so it can slide out from under the zoom-in button and back; inert while hidden. -->
      <div class="reset-slot" ?data-shown=${this._viewChanged}>
        <button
          type="button"
          class="zoom-button reset-button"
          aria-label="Reset view"
          title="Reset view"
          ?inert=${!this._viewChanged}
          aria-hidden=${this._viewChanged ? 'false' : 'true'}
          @click=${reset}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M2.2 4.5A5.5 5.5 0 1 1 1.5 7.5M2.2 1.3v3.2h3.2"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
      <button type="button" class="zoom-button" aria-label="Zoom in" @click=${() => zoomBy(ZOOM_STEP)}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M7 1v12M1 7h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      </button>
      <button type="button" class="zoom-button" aria-label="Zoom out" @click=${() => zoomBy(1 / ZOOM_STEP)}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path d="M1 7h12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      </button>
    </div>`;
  }

  /** A row of the connections list under the pointer or focus marks its node in the graph. */
  private pointAtNode(id: string | null): void {
    const root = this.chartRoot();
    if (root) setNetworkGraphPointed(root, id);
  }

  /** A node hovered in the graph lights its row in the connections list, if it has one. */
  private markConnectionRow(id: string | null): void {
    for (const row of this.shadowRoot?.querySelectorAll<HTMLElement>('.connection-button') ?? []) {
      row.toggleAttribute('data-hovered', row.dataset.node === id);
    }
  }

  /** Neighbours of the selected node, strongest link first. */
  private renderConnections(shown: ShownGraph, linkValue: string | undefined) {
    const id = this._activeNodeId;
    if (!this.showConnections || !id || !shown.nodes.some((node) => node.id === id)) return nothing;
    const connections = getConnectionList(id, shown.nodes, shown.links);
    const maxWeight = connections[0]?.weight ?? 0;
    // The list, its fade under the curves, then the curves over the fade and under the list.
    return html`<div class="connections-panel" data-side=${this._connectionsSide}>
        <aside class="connections-box" aria-label="Connections" @wheel=${this.zoomThroughPanel}>
          <div
            class="connections-scroll"
            @scroll=${() => {
              this.markMoreConnections();
              this.scheduleFan();
            }}
          >
            <p class="connections-title">Connections:</p>
            <ul class="connections-list">
              ${connections.map(({ node, weight }) => {
                const share = maxWeight ? weight / maxWeight : 0;
                const ring =
                  CONNECTION_RING_MIN + (CONNECTION_RING_MAX - CONNECTION_RING_MIN) * Math.sqrt(share);
                return html`<li class="connection-item">
                  <button
                    type="button"
                    class="connection-button"
                    data-node=${node.id}
                    @click=${() => this.selectNode(node.id)}
                    @mouseenter=${() => this.pointAtNode(node.id)}
                    @mouseleave=${() => this.pointAtNode(null)}
                    @focus=${() => this.pointAtNode(node.id)}
                    @blur=${() => this.pointAtNode(null)}
                  >
                    <span class="connection-dot" data-dot=${node.id} style="--ring:${ring * 2}px"></span>
                    <span class="connection-text">
                      <span class="connection-name">${node.label}</span>
                      <span class="connection-sub">
                        ${formatNodeValue(weight)}
                        ${linkValue ?? (weight === 1 ? 'connection' : 'connections')}
                      </span>
                    </span>
                  </button>
                </li>`;
              })}
            </ul>
          </div>
        </aside>
      </div>
      <svg class="fan-overlay" aria-hidden="true">
        ${connections.map(
          ({ node }) => svg`<path
            class="fan-path"
            data-target=${node.id}
            fill="none"
            stroke="var(--graph-accent)"
            stroke-opacity="0.7"
            stroke-width="1.5"
            stroke-dasharray="0.5 4"
            stroke-linecap="round"
          />`,
        )}
      </svg>`;
  }

  /** A zooming wheel over the panel zooms the graph under it, as it would anywhere else on the stage. */
  private readonly zoomThroughPanel = (event: WheelEvent): void => {
    if (!this.wheelZoom && !event.ctrlKey && !event.metaKey) return;
    const canvas = this.chartRoot()?.querySelector('svg');
    if (!canvas) return;
    event.preventDefault();
    canvas.dispatchEvent(new WheelEvent('wheel', event));
  };

  private renderViewToggle(hidden: boolean) {
    return html`<div class="view-toggle" ?hidden=${hidden} role="tablist" aria-label="Chart view">
      ${VIEWS.map(
        ({ value, label }) => html`<button
          type="button"
          role="tab"
          class="view-button"
          aria-selected=${this._view === value}
          ?data-active=${this._view === value}
          @click=${() => this.setView(value)}
        >
          ${label}
        </button>`,
      )}
    </div>`;
  }

  private renderTopics(
    topics: NetworkTopic[],
    compact: boolean,
    docked: boolean,
  ): TemplateResult | typeof nothing {
    const labels = this._model?.labels;
    return renderTrends({
      topics,
      selected: this._topicName,
      open: this._trendsOpen,
      moving: this._trendsMoving,
      title: labels?.topics,
      changeHint: labels?.topicChange,
      compact,
      raised: this._trendsRaised,
      docked,
      listMaxHeight: docked
        ? Math.max(DOCKED_LIST_MIN_HEIGHT, this._stageHeight - DOCKED_LIST_TOP_ROOM)
        : TRENDS_LIST_HEIGHT,
      listId: `${this._chartId}-topics`,
      countedFromGraph: !this.model().topics?.length,
      offGraph: new Set(
        topics
          .filter((topic) => !this.shownGraph().nodes.some((node) => inTopic(node, topic.name)))
          .map((topic) => topic.name),
      ),
      onSelect: (name) => {
        this._topicName = name;
      },
      onToggle: () => {
        this._trendsOpen = !this._trendsOpen;
      },
      onOpen: () => {
        this._trendsOpen = true;
      },
      onClose: () => {
        this._trendsOpen = false;
      },
    });
  }

  /** The details column: the node card in the focus view, else the topic. */
  private renderDetails(
    model: NetworkGraphModel,
    shown: ShownGraph,
    topics: NetworkTopic[],
    focusNode: NetworkNode | null,
    compact: boolean,
  ): TemplateResult | typeof nothing {
    const { labels } = model;
    const topic = topics.find((item) => item.name === this._topicName) ?? null;
    const ranking = topic?.ranking ?? model.ranking ?? [];
    const detailNode = shown.nodes.find((node) => node.id === this._detailId) ?? focusNode;

    let body: TemplateResult;
    let title: string;
    let subtitle: string | undefined;
    if (focusNode && detailNode) {
      subtitle = detailNode.role ?? detailNode.type;
      const topicNames = topics.map((item) => item.name);
      const metrics = detailNode.metrics ?? [];
      const metric = metrics[Math.min(this._cardMetricIndex, metrics.length - 1)];
      const counts = getConnectionCounts(shown.nodes, shown.links);
      title = detailNode.label;
      body = renderNodeDetails({
        node: detailNode,
        connections: getConnectionList(detailNode.id, shown.nodes, shown.links),
        topics: getNodeTopics(detailNode, topicNames),
        topicName: this._topicName,
        ranking,
        connectionsOf: (name) => counts.get(name),
        labels,
        tab: this._cardTab,
        metricIndex: this._cardMetricIndex,
        series: getPeriodSeries(metric?.series ?? [], CARD_CHART_MONTHS),
        chart: this.metricChart,
        onTab: (tab) => {
          this._cardTab = tab;
        },
        onMetric: (index) => {
          this._cardMetricIndex = index;
        },
        onTopicSelect: (name) => {
          this._topicName = name;
        },
        onNodeSelect: (id) => {
          this._detailId = id;
        },
      });
    } else if (ranking.length || topic?.metrics?.length) {
      const metrics = topic?.metrics ?? [];
      const metric = metrics[Math.min(this._metricIndex, metrics.length - 1)];
      // A topic without metrics of its own shows only the data's ranking: named after it, not the topic.
      title = metrics.length && topic ? topic.name : (labels?.ranking ?? 'Ranking');
      body = renderTopicSidebar({
        topic,
        ranking,
        labels,
        period: this._period,
        metricIndex: this._metricIndex,
        ascending: this._ascending,
        series: getPeriodSeries(metric?.series ?? [], this._period),
        chart: this.metricChart,
        picker: this.menuPicker,
        onPeriod: (months) => {
          this._period = months;
        },
        onMetric: (index) => {
          this._metricIndex = index;
        },
        onSort: () => {
          this._ascending = !this._ascending;
        },
      });
    } else {
      return nothing;
    }

    if (!compact) return body;
    return renderCompactDetails({
      title,
      subtitle,
      fixedHeight: !!focusNode,
      metrics: focusNode ? [] : topic?.metrics,
      open: this._detailsOpen,
      bodyId: `${this._chartId}-details`,
      body,
      onToggle: () => {
        this._detailsOpen = !this._detailsOpen;
      },
    });
  }

  private renderFocus(model: NetworkGraphModel, topics: NetworkTopic[], node: NetworkNode) {
    // Only the topics of the linked nodes in view: another would dim them all. The selected topic
    // stays, faded when none of them is in it, so the picker still shows what is picked.
    const { nodes, links } = this.shownGraph();
    const linked = focusLinkedNodes(node, nodes, links);
    const muted = new Set<string>();
    const offered = topics.filter((topic) => {
      if (linked.some((item) => inTopic(item, topic.name))) return true;
      if (topic.name !== this._topicName) return false;
      muted.add(topic.name);
      return true;
    });
    return html`<div
      class="focus-overlay"
      tabindex="-1"
      role="dialog"
      aria-label=${`Focus on ${node.label}`}
      @keydown=${(event: KeyboardEvent) => {
        if (event.key === 'Escape') this.closeFocus();
      }}
    >
      ${renderFocusHeader({
        node,
        topicNames: offered.map((topic) => topic.name),
        mutedTopics: muted,
        topicName: this._topicName,
        topicLabel: model.labels?.topic,
        picker: this.menuPicker,
        onClose: () => this.closeFocus(),
        onTopicChange: (name) => {
          this._topicName = name;
        },
      })}
      <div class="focus-canvas"></div>
    </div>`;
  }

  override render() {
    const model = this.model();
    const shown = this.shownGraph();
    const topics = getNetworkTopics(model);
    const isHeatmap = this._view === 'heatmap';
    const focusNode = isHeatmap
      ? null
      : (shown.nodes.find((node) => node.id === this._focusId) ?? null);
    const isFocus = !!focusNode;
    const width = this._layoutWidth;
    const compact = width > 0 && width < COMPACT_WIDTH;
    const dates = getDataDates(model);
    // A single date leaves nothing to pick.
    const date = dates.length > 1 ? this._date : null;
    const trendsDocked = date != null && width >= DOCKED_TRENDS_WIDTH;
    // Centred, so the same room on both sides: the wider of the toggle and the zoom buttons.
    const dataControlSide = Math.max(
      TOGGLE_OFFSET + (this._toggleWidth ? this._toggleWidth + 8 : 0),
      ZOOM_ROOM,
    );
    const showDataControl = width - 2 * dataControlSide >= DATA_CONTROL_MIN_WIDTH;

    return html`
      <div class="widget-shell" part="shell">
        ${this.renderShellHeader(this.headerTitle())}
        <div class="widget-body">
          <div
            class="network-layout"
            ?hidden=${this._empty && !this.message}
            ?data-compact=${compact}
            style=${this.stageStyle()}
          >
            <div class="network-main">
              <div class="network-stage">
                ${this.renderViewToggle(isFocus)}
                <div class="chart-root" part="chart" ?data-covered=${isHeatmap || isFocus}></div>
                ${isHeatmap || isFocus ? nothing : this.renderZoomControls()}
                ${isHeatmap || isFocus
                  ? nothing
                  : this.renderConnections(shown, model.labels?.linkValue)}
                <div class="heatmap-pane" ?hidden=${!isHeatmap}>
                  <div class="heatmap-root" part="heatmap" @scroll=${() => this.syncHeatmapFade()}></div>
                  <div class="heatmap-fade"></div>
                </div>
                ${focusNode ? this.renderFocus(model, topics, focusNode) : nothing}
                ${isFocus ? nothing : this.renderLegend(compact)}
                ${isFocus || trendsDocked || isHeatmap
                  ? nothing
                  : // Over the heatmap a topic changes nothing and the list would cover its last rows.
                    this.renderTopics(topics, compact, false)}
                ${this.message ? html`<div class="stage-message">${this.message}</div>` : nothing}
                <div
                  class="data-control"
                  ?hidden=${isFocus || !showDataControl}
                  style="max-width:calc(100% - ${2 * dataControlSide}px);height:${this._toggleHeight}px"
                >
                  <slot name="data-control"></slot>
                </div>
              </div>
              ${date != null
                ? renderTimeline({
                    value: date,
                    dates,
                    compact,
                    leading:
                      trendsDocked && !isFocus ? this.renderTopics(topics, compact, true) : nothing,
                    onChange: (time) => this.setDate(time),
                  })
                : nothing}
            </div>
            ${this.renderDetails(model, shown, topics, focusNode, compact)}
          </div>
          ${this._empty && !this.message
            ? html`<div class="empty" part="empty">${dsText('Network graph requires a nodes and links payload.', { size: 'md' })}</div>`
            : nothing}
          ${this.renderShellLabelTooltip()}
        </div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ui9000-network-graph': Ui9000NetworkGraph;
  }
}

export function registerNetworkGraph(): void {
  if (!customElements.get('ui9000-network-graph')) {
    customElements.define('ui9000-network-graph', Ui9000NetworkGraph);
  }
}

registerNetworkGraph();
