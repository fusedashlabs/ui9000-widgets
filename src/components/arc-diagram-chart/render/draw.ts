import { select } from 'd3-selection';

import { motion, onMotionProgress } from '../../../motion/tag.js';
import { motionSettings } from '../../../motion/tokens.js';
import type { WidgetTheme } from '../../../types/index.js';
import { formatFuseNumber } from '../../../utils/format-text.js';
import { truncateString } from '../../../utils/truncate.js';
import {
  arcPath,
  groupSpans,
  layoutArcDiagram,
  linkAt,
  type ArcDiagramModel,
  type ArcDiagramView,
  type ArcLayout,
  type ArcLink,
  type ArcNode,
} from '../lib/index.js';

/** Smallest frame the line and its arcs still read in. */
const MIN_SIZE = 120;
/** The headline (total, upward count, group table) needs this much room on both sides. */
const HEADLINE_MIN = 240;
/** What stays of an arc outside the focus. */
const ARC_DIM = 0.25;
/** …on a dark card, where the dimmed arcs still add up as light and would wash out the ones in focus. */
const ARC_DIM_DARK = 0.12;
/** How long the arcs take to draw in (ms), as in the design. */
const DRAW_IN = 900;
/** When the arcs start drawing in, after the start of the data phase (ms): the bars have begun to grow. */
const DRAW_IN_DELAY = 120;

/** What is lit: a node (its index), a group (its name) or a link (its index in the model's links). */
export type ArcDiagramFocus =
  | { kind: 'node'; index: number }
  | { kind: 'group'; group: string }
  | { kind: 'link'; index: number }
  | null;
type Focus = ArcDiagramFocus;

export type ArcDiagramHover =
  | { kind: 'node'; node: ArcNode; event: MouseEvent }
  | { kind: 'link'; link: ArcLink; from: ArcNode; to: ArcNode; event: MouseEvent };

/** The line under the header: what is in focus, as runs of text (strong ones in the text colour). */
export type ArcDiagramReadout = Array<{ text: string; strong?: boolean }>;

export interface RenderArcDiagramOptions {
  model: ArcDiagramModel;
  width: number;
  height: number;
  view?: ArcDiagramView;
  /** Only arcs that skip at least this many nodes (0: all). */
  minSpan?: number;
  theme: WidgetTheme;
  themeMode?: 'light' | 'dark';
  /** Colour of a group: its nodes' bars and the arcs they start. */
  colorFor: (group: string) => string;
  /** Colour of the links that point back up the order. */
  warnColor: string;
  /** Total, upward count and group table in the free corner. */
  showHeadline?: boolean;
  onHover?: (payload: ArcDiagramHover) => void;
  onLeave?: () => void;
  /** The focus changed: what to read in the line under the header (null: nothing in focus). */
  onFocus?: (readout: ArcDiagramReadout | null) => void;
  /** A focus held by a click on an earlier draw of the same data: it stays held (unless the span filter hides it). */
  held?: ArcDiagramFocus;
  /** A click held or released a focus: hand it back as `held` on the next draw. */
  onHold?: (held: ArcDiagramFocus) => void;
}

export interface ArcDiagramHandle {
  /** Draw the arcs in again on the picture as it is (the view changed): each grows from its left or top end. */
  drawIn(): void;
}

const lower = (text: string, fallback: string): string => (text ? text.toLowerCase() : fallback);

/**
 * Arc diagram: nodes on a line, grouped and in order, every link a half circle between its two nodes, so
 * neighbours get small arcs and far-apart nodes big ones. The arcs are thin and translucent and sit on one canvas
 * (thousands of them), so where many overlap the colour builds into a density map; on a dark card they add up as
 * light. Each node has a bar sized by its links. Hover an arc, a bar or a group name to light its links; click holds
 * it, click on empty space releases it.
 */
export function renderArcDiagram(container: HTMLElement, options: RenderArcDiagramOptions): ArcDiagramHandle | null {
  const { model, width, height, theme, themeMode = 'light', colorFor, warnColor, onHover, onLeave, onFocus } = options;
  const view = options.view ?? 'horizontal';
  const minSpan = Math.max(0, options.minSpan ?? 0);

  container.replaceChildren();
  if (!model.links.length || width < MIN_SIZE || height < MIN_SIZE) return null;
  const laidOut = layoutArcDiagram(model, width, height, view);
  if (!laidOut) return null;
  // Hoisted helpers below do not keep the null check, so they read this one.
  const layout: ArcLayout = laidOut;
  const horizontal = view === 'horizontal';
  const n = model.nodes.length;
  const pos = layout.positions;
  const halo = theme.surface ?? theme.background;
  const colors = model.nodes.map((node) => colorFor(node.group));
  const nodeLabel = lower(model.nodeLabel, 'nodes');
  const linkLabel = model.weighted ? lower(model.valueLabel, 'links') : 'links';

  const shown = (l: ArcLink): boolean => l.span >= minSpan;
  const visible = model.links.filter(shown);
  const neighbours = model.nodes.map(() => new Set<number>());
  for (const l of model.links) {
    neighbours[l.source]!.add(l.target);
    neighbours[l.target]!.add(l.source);
  }

  const keep = (f: Focus | undefined): Focus => {
    if (!f) return null;
    if (f.kind === 'node') return f.index >= 0 && f.index < n ? f : null;
    if (f.kind === 'link') return model.links[f.index] && shown(model.links[f.index]!) ? f : null;
    return model.nodes.some((node) => node.group === f.group) ? f : null;
  };
  let hover: Focus = null;
  let held: Focus = keep(options.held);
  // a held focus stays put while the pointer reads other marks
  const focus = (): Focus => held ?? hover;
  const same = (a: Focus, b: Focus): boolean =>
    !!a &&
    !!b &&
    a.kind === b.kind &&
    (a.kind === 'group' ? a.group === (b as typeof a).group : a.index === (b as { index: number }).index);

  const stage = document.createElement('div');
  stage.className = 'arc-stage';
  stage.style.cssText = `position:relative;width:${width}px;height:${height}px;`;
  container.append(stage);

  // ── the arcs ───────────────────────────────────────────────────────────────────────────────
  const canvas = document.createElement('canvas');
  canvas.className = 'arc-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
  stage.append(canvas);

  const maxWeight = Math.max(1, ...model.links.map((l) => l.weight));
  const baseAlpha = Math.max(0.05, Math.min(0.5, 7 / Math.sqrt(Math.max(1, visible.length))));
  const lineStart = pos[0]!;
  const lineLength = Math.max(1, pos[n - 1]! - lineStart);
  /** 0 → 1 while the arcs draw in; 1 at rest. */
  let progress = 1;

  // Entrance: the motion engine keeps time (held until the chart is in view, Replay, reduced motion, speed) and the
  // canvas repaints every frame, each arc growing in its own time.
  onMotionProgress(
    canvas,
    (p) => {
      progress = p;
      paint(focus());
    },
    { d: DRAW_IN_DELAY, dur: DRAW_IN },
  );

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const dark = themeMode === 'dark';
  const focusAlpha = dark ? Math.max(0.8, Math.min(0.95, baseAlpha * 4)) : Math.min(0.9, baseAlpha * 4);

  /** A canvas at the card's size and pixel ratio, cleared, its context ready to draw in CSS pixels. */
  function prepare(target: HTMLCanvasElement): CanvasRenderingContext2D | null {
    const ctx = target.getContext('2d');
    if (!ctx) return null;
    const w = Math.round(width * dpr);
    const h = Math.round(height * dpr);
    if (target.width !== w) target.width = w;
    if (target.height !== h) target.height = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineCap = 'butt';
    return ctx;
  }

  /** Links back up the order are the story: always clearly visible, never past full strength. */
  const upAlpha = Math.min(1, Math.max(0.35, baseAlpha * 3));

  /**
   * Strokes the arcs in batches, one path per colour, strength and width (widths to a tenth of a pixel), the arcs back
   * up the order last so they sit on top. Setting the colour, strength and width for each of thousands of arcs in turn
   * was slow, and Safari let arcs keep the warning colour of one before them: on a dark card, where the arcs add up as
   * light, the whole picture turned orange.
   */
  function strokeArcs(ctx: CanvasRenderingContext2D, arcs: Array<[ArcLink, number, number]>): void {
    const batches = new Map<string, { color: string; alpha: number; width: number; up: boolean; links: ArcLink[] }>();
    for (const [l, alpha, lineWidth] of arcs) {
      const color = l.upward ? warnColor : colors[l.source]!;
      const width = Math.round(lineWidth * 10) / 10;
      const key = `${l.upward ? 1 : 0}|${color}|${alpha}|${width}`;
      const batch = batches.get(key);
      if (batch) batch.links.push(l);
      else batches.set(key, { color, alpha, width, up: l.upward, links: [l] });
    }
    const ordered = [...batches.values()].sort((x, y) => Number(x.up) - Number(y.up));
    for (const batch of ordered) {
      ctx.beginPath();
      let any = false;
      for (const l of batch.links) {
        const a = pos[l.source]!;
        const b = pos[l.target]!;
        const lo = Math.min(a, b);
        // draw-in: each arc grows from its left (top) end, the ones further left (up) first
        const e = progress >= 1 ? 1 : Math.max(0, Math.min(1, (progress - ((lo - lineStart) / lineLength) * 0.5) / 0.5));
        if (e <= 0) continue;
        const r = Math.abs(b - a) / 2;
        any = true;
        // each arc its own piece of the path: no line joins it to the one before
        if (horizontal) {
          ctx.moveTo(lo, layout.axis);
          ctx.arc(lo + r, layout.axis, r, Math.PI, Math.PI + Math.PI * e);
        } else {
          ctx.moveTo(layout.axis, lo);
          ctx.arc(layout.axis, lo + r, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * e);
        }
      }
      if (!any) continue;
      ctx.globalAlpha = batch.alpha;
      ctx.strokeStyle = batch.color;
      ctx.lineWidth = batch.width;
      ctx.stroke();
    }
  }

  /** Every shown arc but the ones to skip (those in focus), at rest or dimmed behind a focus. */
  function strokeAll(ctx: CanvasRenderingContext2D, dimmed: boolean, skip?: (l: ArcLink, i: number) => boolean): void {
    // on a dark card the arcs add up as light, so where many overlap the colour builds into a density map
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    const dim = dimmed ? (dark ? ARC_DIM_DARK : ARC_DIM) : 1;
    const arcs: Array<[ArcLink, number, number]> = [];
    model.links.forEach((l, i) => {
      if (!shown(l) || skip?.(l, i)) return;
      arcs.push([l, (l.upward ? upAlpha : baseAlpha) * dim, 0.6 + 1.2 * Math.sqrt(l.weight / maxWeight)]);
    });
    strokeArcs(ctx, arcs);
    ctx.globalCompositeOperation = 'source-over';
  }

  // Once drawn in, the arcs at rest and the arcs dimmed behind a focus are each painted once, into a canvas of their
  // own: a hover then copies one in and strokes only the arcs in focus, instead of every arc again. Thousands of arcs
  // (with additive blending on a dark card) are what made the hover lag on a big graph.
  const layers: { rest?: HTMLCanvasElement; dimmed?: HTMLCanvasElement } = {};
  function layer(dimmed: boolean): HTMLCanvasElement | null {
    const key = dimmed ? 'dimmed' : 'rest';
    if (layers[key]) return layers[key]!;
    const target = document.createElement('canvas');
    const ctx = prepare(target);
    if (!ctx) return null;
    strokeAll(ctx, dimmed);
    layers[key] = target;
    return target;
  }

  function paint(now: Focus): void {
    const ctx = prepare(canvas);
    if (!ctx) return;

    const inFocus = (l: ArcLink, i: number): boolean => {
      if (!now) return false;
      if (now.kind === 'link') return now.index === i;
      if (now.kind === 'node') return l.source === now.index || l.target === now.index;
      return model.nodes[l.source]!.group === now.group;
    };

    // While the arcs draw in, every frame differs: paint them all. At rest, copy the cached layer.
    const cached = progress >= 1 ? layer(!!now) : null;
    if (cached) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(cached, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    } else {
      strokeAll(ctx, !!now, inFocus);
    }
    if (!now) return;
    // The arcs in focus go on top of the rest (the cached dimmed layer holds faint copies of them, too faint to
    // matter). Added as light on a dark card they would vanish where the dimmed arcs already pile up near white (low
    // over the line), so they are painted over it there too, near full strength.
    const lit: Array<[ArcLink, number, number]> = [];
    model.links.forEach((l, i) => {
      if (shown(l) && inFocus(l, i)) lit.push([l, focusAlpha, 0.9 + 1.6 * Math.sqrt(l.weight / maxWeight)]);
    });
    strokeArcs(ctx, lit);
    ctx.globalAlpha = 1;
  }

  // ── the overlay: hit areas, the arc in focus, the line, the bars and the names ──────────────
  const groupCount = new Set(model.nodes.map((node) => node.group)).size;
  const svg = select(stage)
    .append('svg')
    .attr('class', 'arc-overlay')
    .attr('width', width)
    .attr('height', height)
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('role', 'img')
    .attr(
      'aria-label',
      `Arc diagram: ${formatFuseNumber(model.total)} ${linkLabel} between ${n} ${nodeLabel}` +
        (model.groups.length ? ` in ${groupCount} groups` : ''),
    )
    .style('position', 'absolute')
    .style('left', '0')
    .style('top', '0')
    .style('display', 'block')
    .style('font-family', theme.fontFamily)
    .on('click', () => {
      if (held) options.onHold?.(null);
      held = null;
      apply();
    });

  const toLocal = (event: MouseEvent): [number, number] => {
    const box = (svg.node() as SVGSVGElement).getBoundingClientRect();
    // the card may be drawn scaled (a zoomed dashboard, the docs site's previews)
    const kx = box.width ? width / box.width : 1;
    const ky = box.height ? height / box.height : 1;
    return [(event.clientX - box.left) * kx, (event.clientY - box.top) * ky];
  };

  const linkHover = (event: MouseEvent, index: number): void => {
    const l = model.links[index]!;
    onHover?.({ kind: 'link', link: l, from: model.nodes[l.source]!, to: model.nodes[l.target]!, event });
  };

  // Arcs: the one whose circle passes closest under the pointer.
  const arcHits = svg
    .append('rect')
    .attr('class', 'arc-hits')
    .attr('width', width)
    .attr('height', height)
    .attr('fill', 'transparent')
    .on('mousemove', (event: MouseEvent) => {
      const [x, y] = toLocal(event);
      const index = linkAt(layout, model.links, x, y, minSpan);
      if (index < 0) {
        if (hover?.kind === 'link') {
          hover = null;
          apply();
          onLeave?.();
        }
        return;
      }
      if (hover?.kind !== 'link' || hover.index !== index) {
        hover = { kind: 'link', index };
        apply();
      }
      linkHover(event, index);
    })
    .on('mouseleave', () => {
      if (hover?.kind === 'link') {
        hover = null;
        apply();
      }
      onLeave?.();
    })
    .on('click', (event: MouseEvent) => {
      if (hover?.kind === 'link') toggle(event, hover);
    });

  const focused = svg.append('g').attr('class', 'arc-focus').attr('pointer-events', 'none');

  const p0 = pos[0]! - layout.step / 2;
  const p1 = pos[n - 1]! + layout.step / 2;
  const axisLine = svg
    .append('line')
    .attr('class', 'arc-axis-line')
    .attr('x1', horizontal ? p0 : layout.axis)
    .attr('x2', horizontal ? p1 : layout.axis)
    .attr('y1', horizontal ? layout.axis : p0)
    .attr('y2', horizontal ? layout.axis : p1)
    .attr('stroke', theme.textMuted)
    .attr('stroke-opacity', 0.5)
    .attr('pointer-events', 'none');
  motion(axisLine, 'axisline', { o: horizontal ? 'left' : 'top' });

  // One bar per node, sized by its links (√, so a hub does not flatten the rest); its slot is its hover target.
  const barWidth = Math.max(1, layout.step - (layout.step > 4 ? 1 : 0));
  const barLength = (node: ArcNode): number => Math.max(2, layout.barMax * Math.sqrt(node.degree / model.maxDegree));
  const nodeGroups = svg
    .append('g')
    .attr('class', 'arc-nodes')
    .selectAll<SVGGElement, ArcNode>('g')
    .data(model.nodes, (d) => d.key)
    .join('g')
    .attr('class', 'arc-node')
    .style('cursor', 'pointer')
    .on('mouseenter', (event: MouseEvent, d) => {
      hover = { kind: 'node', index: d.index };
      apply();
      onHover?.({ kind: 'node', node: d, event });
    })
    .on('mousemove', (event: MouseEvent, d) => onHover?.({ kind: 'node', node: d, event }))
    .on('mouseleave', (event: MouseEvent) => {
      // straight onto the next bar: its mouseenter takes over, without a pass through nothing in focus (a second
      // repaint, and a tooltip closed and opened again) at every step of a sweep along the line
      if ((event.relatedTarget as Element | null)?.closest?.('.arc-node')) return;
      hover = null;
      apply();
      onLeave?.();
    })
    .on('click', (event: MouseEvent, d) => toggle(event, { kind: 'node', index: d.index }));

  nodeGroups
    .append('rect')
    .attr('class', 'arc-node-hit')
    .attr('fill', 'transparent')
    .each(function (d) {
      const p = pos[d.index]!;
      const r = select(this);
      if (horizontal) {
        r.attr('x', p - layout.step / 2).attr('y', layout.axis - 10).attr('width', layout.step).attr('height', layout.barMax + 14);
      } else {
        r.attr('x', layout.axis - layout.barMax - 4).attr('y', p - layout.step / 2).attr('width', layout.barMax + 14).attr('height', layout.step);
      }
    });

  const bars = nodeGroups
    .append('rect')
    .attr('class', 'arc-bar')
    .attr('fill', (d) => colors[d.index]!)
    .each(function (d) {
      const p = pos[d.index]!;
      const length = barLength(d);
      const r = select(this);
      if (horizontal) r.attr('x', p - barWidth / 2).attr('y', layout.axis + 3).attr('width', barWidth).attr('height', length);
      else r.attr('x', layout.axis - 3 - length).attr('y', p - barWidth / 2).attr('width', length).attr('height', barWidth);
    })
    .style('transition', 'opacity 0.15s ease');
  // Entrance: the bars grow out of the line, along it.
  motion(bars, 'bar', { i: (d) => d.index, o: horizontal ? 'top' : 'right', key: (d) => d.key });

  // Vertical, with rows tall enough: every node's name left of its bar.
  const names = layout.showNames
    ? nodeGroups
        .append('text')
        .attr('class', 'arc-name')
        .attr('x', layout.axis - layout.barMax - 10)
        .attr('y', (d) => pos[d.index]!)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('font-size', Math.min(11, layout.step * 0.8))
        .text((d) => truncateString(d.name, 16))
    : null;
  if (names) motion(names, 'label', { i: (d) => d.index });

  // Group names: under the bars (horizontal) or left of them (vertical); a thin rule when the node names are shown.
  const spans = groupSpans(model).map((span) => ({
    ...span,
    a: pos[span.from]! - layout.step / 2,
    b: pos[span.to]! + layout.step / 2,
    color: colors[span.from]!,
  }));
  const ruleX = Math.max(2, layout.axis - layout.barMax - layout.labelWidth - 4);
  const groupEls = svg
    .append('g')
    .attr('class', 'arc-groups')
    .selectAll<SVGGElement, (typeof spans)[number]>('g')
    .data(
      spans.filter((s) => {
        const room = s.b - s.a;
        if (horizontal) return room >= 26;
        return layout.showNames || room >= 14;
      }),
      (d) => d.group,
    )
    .join('g')
    .attr('class', 'arc-group')
    .style('cursor', layout.showNames ? 'default' : 'pointer');
  motion(groupEls, 'label', { i: (_d, i) => i });

  groupEls.each(function (d) {
    const g = select(this);
    const room = d.b - d.a;
    if (horizontal) {
      g.append('line')
        .attr('x1', d.a + 1)
        .attr('x2', d.b - 1)
        .attr('y1', height - 16)
        .attr('y2', height - 16)
        .attr('stroke', d.color)
        .attr('stroke-width', 2);
      g.append('text')
        .attr('x', (d.a + d.b) / 2)
        .attr('y', height - 3)
        .attr('text-anchor', 'middle')
        .attr('font-size', 10)
        .attr('fill', theme.text)
        .text(truncateString(d.group, Math.floor(room / 6)));
      return;
    }
    if (layout.showNames) {
      g.append('line')
        .attr('x1', ruleX)
        .attr('x2', ruleX)
        .attr('y1', d.a + 1)
        .attr('y2', d.b - 1)
        .attr('stroke', d.color)
        .attr('stroke-width', 3)
        .attr('pointer-events', 'none');
      return;
    }
    g.append('line')
      .attr('x1', layout.axis - layout.barMax - 8)
      .attr('x2', layout.axis - layout.barMax - 8)
      .attr('y1', d.a + 1)
      .attr('y2', d.b - 1)
      .attr('stroke', d.color)
      .attr('stroke-width', 2);
    g.append('text')
      .attr('x', layout.axis - layout.barMax - 14)
      .attr('y', (d.a + d.b) / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('font-size', 11)
      .attr('fill', theme.text)
      .text(truncateString(d.group, 14));
  });
  // A rule beside the node names is only a marker: the names are the targets then.
  if (!layout.showNames) {
    groupEls
      .on('mouseenter', (_event: MouseEvent, d) => {
        hover = { kind: 'group', group: d.group };
        apply();
      })
      .on('mouseleave', () => {
        hover = null;
        apply();
      })
      .on('click', (event: MouseEvent, d) => toggle(event, { kind: 'group', group: d.group }));
  }

  // ── the headline: total, how many point back up, and the group in focus's table ─────────────
  const showHeadline = options.showHeadline !== false && Math.min(width, height) >= HEADLINE_MIN;
  const visibleTotal = visible.reduce((sum, l) => sum + l.weight, 0);
  const upTotal = visible.reduce((sum, l) => (l.upward ? sum + l.weight : sum), 0);
  let table: HTMLDivElement | null = null;
  if (showHeadline) {
    const headline = document.createElement('div');
    headline.className = `arc-headline ${horizontal ? 'at-left' : 'at-right'}`;
    const total = document.createElement('strong');
    total.textContent = formatFuseNumber(visibleTotal);
    const caption = document.createElement('span');
    caption.textContent =
      `${linkLabel} between ${formatFuseNumber(n)} ${nodeLabel}` + (minSpan > 0 ? ` · ${minSpan}+ apart` : '');
    headline.append(total, caption);
    motion(select(total), 'value', { key: 'total' });
    motion(select(caption), 'label');
    if (upTotal > 0) {
      const chip = document.createElement('div');
      chip.className = 'arc-up';
      const mark = document.createElement('i');
      mark.style.borderColor = warnColor;
      chip.append(mark, `${formatFuseNumber(upTotal)} point up the stack`);
      headline.append(chip);
      motion(select(chip), 'label', { i: 1 });
    }
    table = document.createElement('div');
    table.className = 'arc-table';
    headline.append(table);
    stage.append(headline);
  }

  function drawTable(group: string | null): void {
    if (!table) return;
    table.replaceChildren();
    if (!group) return;
    const sums = new Map<string, number>();
    for (const l of visible) {
      if (model.nodes[l.source]!.group !== group) continue;
      const to = model.nodes[l.target]!.group;
      sums.set(to, (sums.get(to) ?? 0) + l.weight);
    }
    const rows = model.groups.filter((g) => sums.has(g)).map((g) => ({ group: g, value: sums.get(g)! }));
    if (!rows.length) return;
    const max = Math.max(1, ...rows.map((r) => r.value));
    const rank = model.groups.indexOf(group);
    const title = document.createElement('b');
    title.textContent = `${truncateString(group, 16)} links to`;
    table.append(title);
    for (const r of rows) {
      const row = document.createElement('div');
      row.className = 'arc-table-row';
      const name = document.createElement('span');
      name.textContent = truncateString(r.group, 12);
      const track = document.createElement('span');
      track.className = 'arc-table-bar';
      const fill = document.createElement('i');
      fill.style.width = `${(r.value / max) * 100}%`;
      fill.style.background = colorFor(r.group);
      track.append(fill);
      const value = document.createElement('em');
      value.textContent = formatFuseNumber(r.value);
      if (model.groups.indexOf(r.group) < rank) {
        value.style.color = warnColor;
        value.style.fontWeight = '600';
      }
      row.append(name, track, value);
      table.append(row);
    }
  }

  function toggle(event: MouseEvent, next: Focus): void {
    event.stopPropagation();
    held = same(held, next) ? null : next;
    options.onHold?.(held);
    apply();
  }

  function readout(now: Focus): ArcDiagramReadout | null {
    if (!now) return null;
    if (now.kind === 'node') {
      const node = model.nodes[now.index]!;
      return [
        { text: truncateString(node.name, 30), strong: true },
        { text: `${node.group ? ` · ${node.group}` : ''} · ${formatFuseNumber(node.out)} out · ${formatFuseNumber(node.in)} in` },
      ];
    }
    if (now.kind === 'link') {
      const l = model.links[now.index]!;
      return [
        { text: truncateString(model.nodes[l.source]!.name, 24), strong: true },
        { text: ' → ' },
        { text: truncateString(model.nodes[l.target]!.name, 24), strong: true },
        { text: ` · ${formatFuseNumber(l.weight)} ${linkLabel} · ${l.span} ${nodeLabel} apart` },
      ];
    }
    // the links the span filter leaves, as the headline and the table count them
    const out = visible.reduce((sum, l) => (model.nodes[l.source]!.group === now.group ? sum + l.weight : sum), 0);
    return [{ text: now.group, strong: true }, { text: ` · ${formatFuseNumber(out)} ${linkLabel} out` }];
  }

  const focusKey = (f: Focus): string => (!f ? '' : f.kind === 'group' ? `group:${f.group}` : `${f.kind}:${f.index}`);
  let lastFocus: string | null = null;

  function apply(): void {
    const now = focus();
    paint(now);

    const link = now?.kind === 'link' ? model.links[now.index]! : null;
    const nodeIndex = now?.kind === 'node' ? now.index : -1;
    const group = now?.kind === 'group' ? now.group : null;
    const on = (node: ArcNode): boolean => {
      if (!now) return true;
      if (group !== null) return node.group === group;
      if (link) return node.index === link.source || node.index === link.target;
      return node.index === nodeIndex || neighbours[nodeIndex]!.has(node.index);
    };

    // the arc in focus, crisp over the canvas, on a halo in the card's colour
    focused
      .selectAll('path')
      .data(link ? [link, link] : [])
      .join('path')
      .attr('d', (d) => arcPath(layout, d))
      .attr('fill', 'none')
      .attr('stroke', (d, i) => (i === 0 ? halo : d.upward ? warnColor : colors[d.source]!))
      .attr('stroke-width', (_d, i) => (i === 0 ? 5 : 2.2));
    arcHits.style('cursor', hover?.kind === 'link' ? 'pointer' : 'default');

    bars.attr('opacity', (d) => (on(d) ? (d.index === nodeIndex ? 1 : 0.85) : 0.2));
    names
      ?.attr('font-weight', (d) => (d.index === nodeIndex ? 600 : 400))
      .attr('fill', (d) => (on(d) ? theme.text : theme.textMuted))
      .attr('opacity', (d) => (on(d) ? 1 : 0.5));
    groupEls.each(function (d) {
      const lit = group === null || group === d.group;
      const g = select(this);
      g.select('line').attr('opacity', lit ? 1 : 0.3);
      g.select('text')
        .attr('opacity', lit ? 1 : 0.4)
        .attr('font-weight', group === d.group ? 600 : 400);
    });
    drawTable(group);

    // the readout only changes with the focus, not with every move of the pointer along an arc
    const key = focusKey(now);
    if (key !== lastFocus) {
      lastFocus = key;
      onFocus?.(readout(now));
    }
  }

  apply();

  let raf = 0;
  return {
    drawIn(): void {
      const settings = motionSettings();
      if (!settings.enabled) return;
      cancelAnimationFrame(raf);
      const start = performance.now();
      const step = (now: number): void => {
        if (!canvas.isConnected) return;
        progress = Math.min(1, (now - start) / (DRAW_IN * settings.speed));
        paint(focus());
        if (progress < 1) raf = requestAnimationFrame(step);
      };
      progress = 0;
      paint(focus());
      raf = requestAnimationFrame(step);
    },
  };
}
