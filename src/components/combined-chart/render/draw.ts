import { axisBottom, axisLeft, axisRight } from 'd3-axis';
import { scaleBand, scaleLinear, type ScaleLinear } from 'd3-scale';
import { pointer, select, type Selection } from 'd3-selection';
import {
  area as d3Area,
  line as d3Line,
  symbol,
  symbolCircle,
  symbolCross,
  symbolSquare,
  symbolTriangle,
  type SymbolType,
} from 'd3-shape';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import {
  applyLeftGutterYAxisLabels,
  decorateAxisLabels,
  LEFT_GUTTER_MARGIN,
  type AxisLabelTooltipHandlers,
} from '../../../utils/axis-labels.js';
import type { ChartMarkerShape } from '../../../utils/chart-formatting/types.js';
import {
  appendGlowFilter,
  appendLineMarker,
  calculateNumTicks,
  FD,
  fdColors,
  formatCompactNumber,
} from '../../../utils/fusedash-visual.js';
import {
  assignAxes,
  bubbleRadii,
  COMBINED_LAYER_TYPES,
  combinedYDomain,
  fitBubbles,
  formatCombinedNumber,
  type CombinedHover,
  type CombinedLayerType,
  type CombinedModel,
  type CombinedPoint,
  type CombinedSeries,
} from '../lib/index.js';
import { placeValueTags, TAG_FONT, type Box, type TagMark } from './value-tags.js';

export interface RenderCombinedChartOptions extends AxisLabelTooltipHandlers {
  model: CombinedModel;
  /** Layer types to leave out. The colours and the horizontal axis stay as with every layer shown. */
  hidden?: ReadonlySet<CombinedLayerType>;
  width: number;
  height: number;
  theme: WidgetTheme;
  themeMode?: 'light' | 'dark';
  showGrid?: boolean;
  /** Write each line, area and bar value on the plot, where there is room. */
  showValues?: boolean;
  onHover?: (hover: CombinedHover, event: MouseEvent) => void;
  onLeave?: () => void;
}

type G = Selection<SVGGElement, unknown, null, undefined>;
type YScale = ScaleLinear<number, number>;
type PositionValue = Extract<CombinedHover, { kind: 'position' }>['values'][number];

const MARGIN = { top: 10, right: 12, bottom: 21 };
const RIGHT_GUTTER = 48;
/** Room over the highest mark for its value tag. */
const TAG_ROOM = 18;
/** Share of a category's width its bars take together. */
const BAR_SHARE = 0.72;
const BOX_WIDTH = 12;
const BOX_GAP = 4;
/** Markers closer than this run into each other, so a denser line is drawn without them. */
const MARKER_SPACING = 12;
/** How near the pointer has to be to the edge of a dot or bubble to read that one, not the position. */
const DOT_REACH = 10;
const DOT_RADIUS = Math.sqrt(FD.scatterMarkerSize / Math.PI);
/** The largest bubble, as a share of the plot's shorter side. */
const BUBBLE_SHARE = 0.06;
/** Past this many, a ripple around every bubble is a flicker; the entrance of dots stops at the same number. */
const RIPPLE_MAX = 30;
/** Narrowest a category label gets before every second one (or third…) is shown. */
const LABEL_SLOT = 40;
/** Lines trace in once most of the bars and boxes under them have grown (ms). */
const LINE_DELAY = 420;

const SYMBOLS: Record<ChartMarkerShape, { type: SymbolType; rotate: number }> = {
  circle: { type: symbolCircle, rotate: 0 },
  donut: { type: symbolCircle, rotate: 0 },
  cross: { type: symbolCross, rotate: 45 },
  square: { type: symbolSquare, rotate: 0 },
  rhombus: { type: symbolSquare, rotate: 45 },
  triangle: { type: symbolTriangle, rotate: 0 },
};

const formatTick = (value: number): string =>
  formatCompactNumber(value, Number.isInteger(value) && Math.abs(value) < 1000 ? 0 : 2);

/** A box with its top corners (or bottom, for a negative bar) rounded. */
function barPath(x: number, y: number, width: number, height: number, up: boolean): string {
  const r = Math.min(FD.barCornerRadius, width / 2, height);
  return up
    ? `M${x} ${y + height}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + width - r}Q${x + width} ${y} ${x + width} ${y + r}V${y + height}Z`
    : `M${x} ${y}V${y + height - r}Q${x} ${y + height} ${x + r} ${y + height}H${x + width - r}Q${x + width} ${y + height} ${x + width} ${y + height - r}V${y}Z`;
}

/** Every shown layer on one plot: shared horizontal axis, one or two value axes. */
export function renderCombinedChart(container: HTMLElement, options: RenderCombinedChartOptions): void {
  const {
    model,
    hidden,
    width,
    height,
    theme,
    themeMode = 'light',
    showGrid = true,
    showValues = false,
    onHover,
    onLeave,
    onAxisLabelHover,
    onAxisLabelLeave,
  } = options;

  container.replaceChildren();
  const shown = model.series.filter((s) => !hidden?.has(s.type));
  const axes = assignAxes(shown);
  if (!axes.size) return;

  const twoAxes = axes.has('right');
  const plotLeft = LEFT_GUTTER_MARGIN;
  const plotRight = width - (twoAxes ? RIGHT_GUTTER : MARGIN.right);
  const plotTop = MARGIN.top;
  const plotBottom = height - MARGIN.bottom;
  if (plotRight - plotLeft < 8 || plotBottom - plotTop < 8) return;

  const ink = fdColors(themeMode);
  const byCategory = model.xKind === 'category';
  const of = (type: CombinedLayerType): CombinedSeries[] => shown.filter((s) => s.type === type);

  // --- Scales ---------------------------------------------------------------
  const band = scaleBand<string>().domain(model.categories).range([plotLeft, plotRight]);
  const radiusOf = bubbleRadii(model.series, Math.min(FD.bubbleMaxRadius, BUBBLE_SHARE * Math.min(plotRight - plotLeft, plotBottom - plotTop)));
  /** The bubbles of these series along one axis, for `fitBubbles`. */
  const bubblesOn = (series: CombinedSeries[], axis: 'x' | 'y'): Array<{ at: number; r: number }> =>
    series.flatMap((s) => (s.type === 'bubble' ? s.points.map((p) => ({ at: Number(p[axis]), r: radiusOf(s.sizeField, p.size ?? 0) })) : []));
  const linear = scaleLinear()
    // Every bubble, shown or not: turning them off must not move the axis.
    .domain(fitBubbles(model.xExtent, bubblesOn(model.series, 'x'), plotRight - plotLeft))
    .nice()
    .range([plotLeft, plotRight]);
  const xOf = (x: string | number): number =>
    byCategory ? (band(String(x)) ?? NaN) + band.bandwidth() / 2 : linear(Number(x));

  const yOf = new Map<CombinedSeries, YScale>();
  const yScales = [...axes].map(([axis, series]) => {
    const backdrop = shown.some((s) => s.type !== 'histogram');
    const top = plotTop + (showValues ? TAG_ROOM : 0);
    const scale = scaleLinear()
      .domain(fitBubbles(combinedYDomain(series, backdrop), bubblesOn(series, 'y'), plotBottom - top))
      .nice()
      .range([plotBottom, top]);
    for (const s of series) yOf.set(s, scale);
    return { axis, scale, ticks: scale.ticks(calculateNumTicks(plotBottom - plotTop)) };
  });
  const y = (s: CombinedSeries): YScale => yOf.get(s) as YScale;

  const svg = select(container)
    .append('svg')
    .attr('width', width)
    .attr('height', height)
    .attr('role', 'img')
    .attr('aria-label', `Combined chart: ${shown.map((s) => s.label).join(', ')}`)
    .style('display', 'block')
    .style('font-family', theme.fontFamily);
  const defs = svg.append('defs');
  const root = svg.append('g').attr('class', 'plot');

  // --- Grid -----------------------------------------------------------------
  const labelEvery = byCategory ? Math.max(1, Math.ceil(LABEL_SLOT / Math.max(1, band.step()))) : 1;
  const categoryTicks = model.categories.filter((_, i) => i % labelEvery === 0);
  const numberTicks = linear.ticks(Math.max(2, Math.min(10, Math.floor((plotRight - plotLeft) / 70))));
  if (showGrid) {
    const grid = root.append('g').attr('class', 'grid');
    const rule = (x1: number, y1: number, x2: number, y2: number): void => {
      grid
        .append('line')
        .attr('x1', x1)
        .attr('y1', y1)
        .attr('x2', x2)
        .attr('y2', y2)
        .attr('stroke', ink.gridStroke)
        .attr('stroke-dasharray', FD.gridDash)
        .attr('shape-rendering', 'crispEdges');
    };
    for (const x of byCategory ? categoryTicks : numberTicks) rule(xOf(x), plotTop, xOf(x), plotBottom);
    // The left axis only: a second set of rules for the right one would not line up with it.
    for (const t of yScales[0].ticks) rule(plotLeft, yScales[0].scale(t), plotRight, yScales[0].scale(t));
  }

  // --- Layers, back to front ------------------------------------------------
  const layerG = Object.fromEntries(
    COMBINED_LAYER_TYPES.map((type) => [type, root.append('g').attr('class', `layer layer-${type}`)]),
  ) as Record<CombinedLayerType, G>;

  /** A fade from the series colour down to `to` opacity, for areas and bars. */
  const fade = (s: CombinedSeries, from: number, to: number, up = true): string => {
    const id = `ui9000-combined-${s.id.replace(/[^\w-]/g, '_')}-${model.series.indexOf(s)}-${up ? 'up' : 'down'}`;
    if (defs.select(`#${id}`).empty()) {
      const gradient = defs
        .append('linearGradient')
        .attr('id', id)
        .attr('x1', '0%')
        .attr('x2', '0%')
        .attr('y1', up ? '0%' : '100%')
        .attr('y2', up ? '100%' : '0%');
      gradient.append('stop').attr('offset', '0%').attr('stop-color', s.color).attr('stop-opacity', from);
      gradient.append('stop').attr('offset', '100%').attr('stop-color', s.color).attr('stop-opacity', to);
    }
    return `url(#${id})`;
  };

  const drawn = (s: CombinedSeries): CombinedPoint[] => {
    if (!byCategory) return s.points;
    const at = new Map(s.points.map((p) => [String(p.x), p]));
    return model.categories.flatMap((c) => at.get(c) ?? []);
  };

  const tags: Record<'line' | 'area' | 'bar', TagMark[]> = { line: [], area: [], bar: [] };
  const tagText = (value: number): string => (Math.abs(value) >= 1000 ? formatCompactNumber(value) : formatCombinedNumber(value));

  // Boxes stand side by side within their category too.
  const boxes = of('box');
  const boxWidth = Math.max(
    3,
    Math.min(BOX_WIDTH, (band.bandwidth() * BAR_SHARE - BOX_GAP * (boxes.length - 1)) / Math.max(1, boxes.length)),
  );
  const boxesWidth = boxWidth * boxes.length + BOX_GAP * (boxes.length - 1);

  const traced = [...of('area'), ...of('line')];
  const delay = shown.some((s) => s.type === 'bar' || s.type === 'box') ? LINE_DELAY : 0;
  const glow = of('line').length ? appendGlowFilter(svg, 'ui9000-combined-glow') : '';

  const trace = (s: CombinedSeries, kind: 'line' | 'area'): void => {
    const points = drawn(s);
    if (!points.length) return;
    const scale = y(s);
    const lane = traced.indexOf(s);
    const px = (p: CombinedPoint): number => xOf(p.x);
    const py = (p: CombinedPoint): number => scale(p.y);
    if (kind === 'area') {
      const fill = layerG.area
        .append('path')
        .attr('class', 'area')
        .attr('fill', fade(s, FD.areaGroupedBarGradientTopOpacity, 0.04))
        .attr('d', d3Area<CombinedPoint>().x(px).y0(scale(0)).y1(py)(points));
      motion(fill, 'area', { d: delay, key: `area ${s.id}` });
    }
    // An area's own line is drawn with the lines, over the bars its fill is behind.
    const g = layerG.line.append('g').attr('class', 'series').attr('data-series', s.id);
    const path = g
      .append('path')
      .attr('class', 'line')
      .attr('fill', 'none')
      .attr('stroke', s.color)
      .attr('stroke-width', FD.lineStrokeWidth)
      .attr('stroke-linecap', 'round')
      .attr('stroke-linejoin', 'round')
      .attr('filter', kind === 'line' ? glow : null)
      .attr('d', d3Line<CombinedPoint>().x(px).y(py)(points));
    motion(path, 'line', { i: lane, d: delay, key: `line ${s.id}` });

    const from = px(points[0]);
    const span = px(points[points.length - 1]) - from || 1;
    if (points.length > 1 && span / (points.length - 1) < MARKER_SPACING) return;
    for (const p of points) {
      const cx = px(p);
      const cy = py(p);
      const dot = g.append('g').attr('class', 'marker').attr('data-x', String(p.x));
      motion(dot, 'dot', { x: (cx - from) / span, lane, d: delay, key: `${s.id}|${p.x}` });
      appendLineMarker(dot, {
        shape: s.marker === 'cross' ? 'donut' : s.marker,
        color: s.color,
        cx,
        cy,
        r: FD.markerRadius,
        themeMode,
      });
      tags[kind].push({
        key: `${s.id}|${p.x}`,
        text: tagText(p.y),
        x: cx,
        y: cy - FD.markerRadius,
        aside: boxes.length ? boxesWidth / 2 + 2 : undefined,
        covers: { x: cx - 5, y: cy - 5, width: 10, height: 10 },
      });
    }
  };

  // Bars stand side by side within their category, one slot per bar series.
  const bars = of('bar');
  const barGap = bars.length > 1 ? FD.barGroupGap : 0;
  const barWidth = Math.max(
    1,
    Math.min(
      (band.bandwidth() * BAR_SHARE - barGap * (bars.length - 1)) / Math.max(1, bars.length),
      bars.length > 1 ? FD.barGroupMaxWidth : FD.barMaxWidth,
    ),
  );
  const groupWidth = barWidth * bars.length + barGap * (bars.length - 1);
  bars.forEach((s, slot) => {
    const scale = y(s);
    const zero = scale(0);
    for (const p of drawn(s)) {
      const up = p.y >= 0;
      const x = xOf(p.x) - groupWidth / 2 + slot * (barWidth + barGap);
      const end = scale(p.y);
      const bar = layerG.bar
        .append('path')
        .attr('class', 'bar')
        .attr('data-x', String(p.x))
        .attr('data-series', s.id)
        .attr('fill', fade(s, 1, FD.barFadeOpacity, up))
        .attr('d', barPath(x, Math.min(end, zero), barWidth, Math.abs(zero - end), up));
      motion(bar, 'bar', {
        o: up ? 'bottom' : 'top',
        i: model.categories.indexOf(String(p.x)) * bars.length + slot,
        key: `${s.id}|${p.x}`,
      });
      tags.bar.push({ key: `${s.id}|${p.x}`, text: tagText(p.y), x: x + barWidth / 2, y: end, below: !up });
    }
  });

  boxes.forEach((s, slot) => {
    const scale = y(s);
    for (const b of s.boxes) {
      const x = xOf(b.x) - boxesWidth / 2 + slot * (boxWidth + BOX_GAP);
      if (!Number.isFinite(x)) continue;
      const cx = x + boxWidth / 2;
      const order = model.categories.indexOf(b.x) * boxes.length + slot;
      const g = layerG.box.append('g').attr('class', 'box').attr('data-x', b.x).attr('data-series', s.id);
      const cap = boxWidth / 3;
      const whiskers = g
        .append('path')
        .attr('class', 'whiskers')
        .attr('fill', 'none')
        .attr('stroke', ink.axisLabelFill)
        .attr(
          'd',
          `M${cx} ${scale(b.low)}V${scale(b.q1)}M${cx} ${scale(b.q3)}V${scale(b.high)}` +
            `M${cx - cap} ${scale(b.low)}H${cx + cap}M${cx - cap} ${scale(b.high)}H${cx + cap}`,
        );
      motion(whiskers, 'bar', { o: 'center', ay: scale(b.median), i: order, slot: order, key: `whiskers ${s.id}|${b.x}` });
      const body = g
        .append('rect')
        .attr('class', 'quartiles')
        .attr('x', x)
        .attr('y', scale(b.q3))
        .attr('width', boxWidth)
        .attr('height', Math.max(1, scale(b.q1) - scale(b.q3)))
        .attr('rx', FD.boxPlotBorderRadius)
        .attr('fill', s.color)
        .attr('fill-opacity', 0.75);
      motion(body, 'bar', { o: 'center', ay: scale(b.median), i: order, slot: order, key: `box ${s.id}|${b.x}` });
      const median = g
        .append('line')
        .attr('class', 'median')
        .attr('x1', x + 1)
        .attr('x2', x + boxWidth - 1)
        .attr('y1', scale(b.median))
        .attr('y2', scale(b.median))
        .attr('stroke', themeMode === 'dark' ? '#13161D' : '#ffffff')
        .attr('stroke-width', 1.5);
      motion(median, 'fade', { i: order });
      for (const value of b.outliers) {
        const dot = g
          .append('circle')
          .attr('class', 'outlier')
          .attr('cx', cx)
          .attr('cy', scale(value))
          .attr('r', 2)
          .attr('fill', 'none')
          .attr('stroke', ink.axisLabelFill);
        motion(dot, 'pop', { i: order });
      }
    }
  });

  for (const s of of('histogram')) {
    const scale = y(s);
    s.bins.forEach((bin, i) => {
      const x = linear(bin.x0);
      const rect = layerG.histogram
        .append('rect')
        .attr('class', 'bin')
        .attr('data-bin', i)
        .attr('x', x)
        .attr('width', Math.max(0.5, linear(bin.x1) - x))
        .attr('y', scale(bin.count))
        .attr('height', scale(0) - scale(bin.count))
        .attr('fill', s.color)
        .attr('fill-opacity', 0.55)
        // Touching bins: without it a hairline of the card shows between them.
        .attr('shape-rendering', 'crispEdges');
      motion(rect, 'bar', { o: 'bottom', i, key: `bin ${s.id}|${i}` });
    });
  }

  const marksOf = (type: 'scatter' | 'bubble') =>
    of(type).flatMap((series) =>
      series.points.map((point, row) => ({
        series,
        point,
        row,
        cx: xOf(point.x),
        cy: y(series)(point.y),
        r: point.size === undefined ? DOT_RADIUS : radiusOf(series.sizeField, point.size),
      })),
    );
  type Dot = ReturnType<typeof marksOf>[number];
  // A left to right wave, whatever order the rows are in.
  const waveOf = (marks: Dot[]): Map<Dot, number> => new Map([...marks].sort((a, b) => a.cx - b.cx).map((d, i) => [d, i]));

  // Largest first, over every group, so a small bubble is never under a large one.
  const bubbles = marksOf('bubble')
    // On whole pixels, where Chrome paints a circle the same before and after its entrance.
    .map((d) => ({ ...d, cx: Math.round(d.cx), cy: Math.round(d.cy), r: Math.max(1, Math.round(d.r * 2) / 2) }))
    .sort((a, b) => b.r - a.r);
  const bubbleWave = waveOf(bubbles);
  const bubbleNodes = layerG.bubble
    .selectAll<SVGCircleElement, Dot>('circle')
    .data(bubbles)
    .join('circle')
    .attr('class', 'bubble')
    .attr('data-series', (d) => d.series.id)
    .attr('cx', (d) => d.cx)
    .attr('cy', (d) => d.cy)
    .attr('r', (d) => d.r)
    // Area cannot say less than nothing, so a negative size is an empty circle.
    .attr('fill', (d) => ((d.point.size ?? 0) < 0 ? 'none' : fade(d.series, FD.bubbleFillTopOpacity, FD.bubbleFillBottomOpacity)))
    .attr('stroke', (d) => d.series.color)
    .attr('stroke-width', 1);
  motion(bubbleNodes, 'pop', { i: (d) => bubbleWave.get(d) ?? 0, key: (d) => `bubble ${d.series.id}|${d.row}` });
  if (bubbles.length > RIPPLE_MAX) bubbleNodes.attr('data-m-ripple', 'off');

  const dots = marksOf('scatter');
  const rank = waveOf(dots);
  const dotNodes = layerG.scatter
    .selectAll<SVGPathElement, Dot>('path')
    .data(dots)
    .join('path')
    .attr('class', 'dot')
    .attr('data-series', (d) => d.series.id)
    .attr('d', (d) => symbol().type(SYMBOLS[d.series.marker].type).size(FD.scatterMarkerSize)())
    .attr('transform', (d) => `translate(${d.cx},${d.cy}) rotate(${SYMBOLS[d.series.marker].rotate})`)
    .attr('fill', (d) => (d.series.marker === 'donut' ? 'none' : d.series.color))
    .attr('stroke', (d) => (d.series.marker === 'donut' ? d.series.color : 'none'))
    .attr('fill-opacity', 0.8);
  motion(dotNodes, 'dot', { i: (d) => rank.get(d) ?? 0, key: (_d, i) => `dot ${i}` });

  for (const s of of('area')) trace(s, 'area');
  for (const s of of('line')) trace(s, 'line');

  // --- Value tags -----------------------------------------------------------
  if (showValues) {
    const frame: Box = { x: plotLeft, y: 0, width: plotRight - plotLeft, height: plotBottom };
    const placed = placeValueTags([...tags.line, ...tags.area, ...tags.bar], frame);
    const tagsG = root.append('g').attr('class', 'value-tags');
    placed.forEach((tag, i) => {
      const g = tagsG.append('g').attr('class', 'value-tag');
      g.append('rect')
        // Half a pixel in, where a 1px outline is sharp.
        .attr('x', tag.x + 0.5)
        .attr('y', tag.y + 0.5)
        .attr('width', tag.width - 1)
        .attr('height', tag.height - 1)
        .attr('rx', 2)
        .attr('fill', themeMode === 'dark' ? '#282E37' : '#F3F4F6')
        .attr('stroke', themeMode === 'dark' ? '#444B57' : '#D3DBE3');
      g.append('text')
        .attr('x', tag.x + tag.width / 2)
        .attr('y', tag.y + tag.height / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'middle')
        .attr('font-size', TAG_FONT)
        .attr('fill', themeMode === 'dark' ? '#EFF0F1' : '#2C2D33')
        .text(tag.text);
      motion(g, 'label', { i, key: `tag ${tag.key}`, glide: 'move' });
    });
  }

  // --- Axes -----------------------------------------------------------------
  const xAxis = root.append('g').attr('class', 'x-axis').attr('transform', `translate(0,${plotBottom})`) as G;
  if (byCategory) xAxis.call(axisBottom(band).tickValues(categoryTicks).tickSize(0).tickPadding(8));
  else {
    xAxis.call(
      axisBottom(linear)
        .tickValues(numberTicks)
        .tickSize(0)
        .tickPadding(8)
        .tickFormat((d) => formatTick(Number(d))),
    );
  }
  xAxis.select('.domain').attr('stroke', ink.axisStroke);
  motion(xAxis.select('.domain'), 'baseline');
  xAxis.selectAll('text').attr('fill', ink.axisLabelFill).attr('font-size', FD.axisLabelSize);
  if (byCategory) decorateAxisLabels(xAxis, { slotWidth: band.step() * labelEvery, onAxisLabelHover, onAxisLabelLeave });

  for (const { axis, scale, ticks } of yScales) {
    const right = axis === 'right';
    const g = root
      .append('g')
      .attr('class', right ? 'y-axis-right' : 'y-axis')
      .attr('transform', `translate(${right ? plotRight : plotLeft},0)`) as G;
    g.call(
      (right ? axisRight(scale) : axisLeft(scale))
        .tickValues(ticks)
        .tickSize(4)
        .tickPadding(6)
        .tickFormat((d) => formatTick(Number(d))),
    );
    g.select('.domain').attr('stroke', 'none');
    g.selectAll('line').attr('stroke', ink.axisStroke);
    if (right) g.selectAll('text').attr('fill', ink.axisLabelFill).attr('font-size', FD.axisLabelSize);
    else applyLeftGutterYAxisLabels(g, plotLeft, { themeMode });
  }

  // --- Hover ----------------------------------------------------------------
  if (!onHover) return;
  const guide = root
    .append('line')
    .attr('class', 'hover-guide')
    .attr('y1', plotTop)
    .attr('y2', plotBottom)
    .attr('stroke', themeMode === 'dark' ? FD.hoverGuideDark : FD.hoverGuideLight)
    .attr('opacity', 0);

  const dimmed = FD.areaGroupedBarDimOpacity;
  const focus = (x: string | null, bin: number | null, dot: Dot | null): void => {
    const marks = root.selectAll<SVGElement, unknown>('.bar, .box');
    marks.attr('opacity', function () {
      return x === null || this.getAttribute('data-x') === x ? 1 : dimmed;
    });
    layerG.histogram.selectAll<SVGElement, unknown>('.bin').attr('opacity', function () {
      return bin === null || this.getAttribute('data-bin') === String(bin) ? 1 : 0.6;
    });
    for (const nodes of [bubbleNodes, dotNodes]) nodes.attr('opacity', (d) => (dot === null || d === dot ? 1 : dimmed));
  };
  const clear = (): void => {
    focus(null, null, null);
    guide.attr('opacity', 0);
    onLeave?.();
  };

  /** Positions with a value to read: the categories, or every point of a line or area. */
  const stops = byCategory
    ? model.categories
    : [...new Set(traced.flatMap((s) => s.points.map((p) => Number(p.x))))];
  const nearest = (mx: number): string | number | null => {
    let best: string | number | null = null;
    let gap = Infinity;
    for (const stop of stops) {
      const d = Math.abs(xOf(stop) - mx);
      if (d < gap) {
        gap = d;
        best = stop;
      }
    }
    return best;
  };

  /** The mark under the pointer, the smallest when several are; else the one whose edge is nearest, within reach. */
  const markAt = (mx: number, my: number): Dot | null => {
    let best: { mark: Dot; far: number; inside: boolean } | null = null;
    for (const mark of [...bubbles, ...dots]) {
      const far = Math.hypot(mark.cx - mx, mark.cy - my);
      if (far > mark.r + DOT_REACH) continue;
      const inside = far <= mark.r;
      const nearer = !best || (inside !== best.inside ? inside : inside && mark.r !== best.mark.r ? mark.r < best.mark.r : far - mark.r < best.far - best.mark.r);
      if (nearer) best = { mark, far, inside };
    }
    return best?.mark ?? null;
  };

  const read = (mx: number, my: number): { hover: CombinedHover; bin: number | null; dot: Dot | null } | null => {
    const dot = markAt(mx, my);
    if (dot) return { hover: { kind: 'dot', series: dot.series, point: dot.point }, bin: null, dot };

    const stop = nearest(mx);
    const value = linear.invert(mx);
    let bin: number | null = null;
    const values = shown.flatMap((series): PositionValue[] => {
      if (series.type === 'histogram') {
        const i = series.bins.findIndex((b, n) => value >= b.x0 && (value < b.x1 || (n === series.bins.length - 1 && value === b.x1)));
        if (i < 0) return [];
        bin = i;
        return [{ series, bin: series.bins[i] }];
      }
      if (series.type === 'scatter' || series.type === 'bubble' || stop === null) return [];
      const box = series.boxes.find((b) => b.x === stop);
      const point = series.points.find((p) => p.x === stop);
      return box || point ? [{ series, box, point }] : [];
    });
    if (!values.length) return null;
    return { hover: { kind: 'position', x: stop ?? value, values }, bin, dot: null };
  };

  root
    .append('rect')
    .attr('class', 'hit-area')
    .attr('x', plotLeft)
    .attr('y', plotTop)
    .attr('width', plotRight - plotLeft)
    .attr('height', plotBottom - plotTop)
    .attr('fill', 'transparent')
    .on('mousemove', (event: MouseEvent) => {
      const [mx, my] = pointer(event, svg.node());
      const found = read(mx, my);
      if (!found) {
        clear();
        return;
      }
      const { hover, bin, dot } = found;
      const at = hover.kind === 'position' ? hover.x : null;
      focus(byCategory && at !== null ? String(at) : null, bin, dot);
      if (at === null) guide.attr('opacity', 0);
      else guide.attr('x1', xOf(at)).attr('x2', xOf(at)).attr('opacity', 0.35);
      onHover(hover, event);
    })
    .on('mouseleave', clear);
}
