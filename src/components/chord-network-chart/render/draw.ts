import { select } from 'd3-selection';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import { fdColors } from '../../../utils/fusedash-visual.js';
import {
  formatChordCount,
  formatChordShare,
  polar,
  truncateChordLabel,
} from '../../chord-flow-chart/lib/index.js';
import {
  layoutChordNetwork,
  linkPath,
  wedgePath,
  type ChordNetworkModel,
  type NetworkLayout,
  type NetworkLink,
  type NetworkNode,
} from '../lib/index.js';

/** Smallest frame that still fits a circle. */
const MIN_SIZE = 120;
/** What stays visible of everything outside the focus. */
const DIM = 0.25;

type Focus = { kind: 'node'; key: string } | { kind: 'link'; id: string } | null;

export type ChordNetworkHover =
  | {
      kind: 'node';
      node: NetworkNode;
      event: MouseEvent;
    }
  | {
      kind: 'link';
      link: NetworkLink;
      /** The connection's share of everything its source sends. */
      share: string;
      event: MouseEvent;
    };

export interface RenderChordNetworkOptions {
  model: ChordNetworkModel;
  width: number;
  height: number;
  theme: WidgetTheme;
  themeMode?: 'light' | 'dark';
  /** Colour of a category — a source's bar and its lines. */
  colorFor: (category: string) => string;
  sourceLabel?: string;
  targetLabel?: string;
  valueLabel?: string;
  onHover?: (payload: ChordNetworkHover) => void;
  onLeave?: () => void;
}

/**
 * Chord network, for tens to hundreds of names: every node in an equal slot
 * round a circle, sources left and targets right, a thin line for each
 * connection and a radial bar for each node. Hover a node to isolate its
 * lines; click holds it, click again releases it.
 */
export function renderChordNetwork(container: HTMLElement, options: RenderChordNetworkOptions): void {
  const { model, width, height, theme, themeMode = 'light', colorFor, onHover, onLeave } = options;

  container.replaceChildren();
  if (!model.links.length || width < MIN_SIZE || height < MIN_SIZE) return;
  const laidOut = layoutChordNetwork(model, width, height);
  if (!laidOut) return;
  // Hoisted helpers below do not keep the null check, so they read this one.
  const layout: NetworkLayout = laidOut;

  const ink = fdColors(themeMode);
  const halo = theme.surface ?? theme.background;
  const nodes = [...layout.nodesA, ...layout.nodesB];
  const sourceLabel = options.sourceLabel ?? model.sourceLabel;
  const targetLabel = options.targetLabel ?? model.targetLabel;
  const valueLabel = options.valueLabel ?? model.valueLabel;

  const linkColor = (link: NetworkLink): string => (link.a.isOther ? ink.gridStroke : colorFor(link.a.category));
  const baseOpacity = Math.min(0.45, Math.max(0.07, 3 / Math.sqrt(layout.links.length)));

  let hover: Focus = null;
  let held: Focus = null;
  const focus = (): Focus => hover ?? held;

  const svg = select(container)
    .append('svg')
    .attr('width', layout.width)
    .attr('height', layout.height)
    .attr('viewBox', `0 0 ${layout.width} ${layout.height}`)
    .attr('role', 'img')
    .attr('aria-label', 'Chord network chart')
    .style('display', 'block')
    .style('font-family', theme.fontFamily)
    .on('click', () => {
      held = null;
      apply();
    });

  // Entrance: the rim draws round, the bars grow out of it in angle order, the hairlines then draw
  // across the circle, and the names rise in once the web is in.
  const rim = svg
    .append('circle')
    .attr('cx', layout.cx)
    .attr('cy', layout.cy)
    .attr('r', layout.radius)
    .attr('fill', 'none')
    .attr('stroke', ink.gridStroke)
    .attr('stroke-opacity', 0.4);
  motion(rim, 'draw', { d: -240, dur: 720 });

  const lines = svg
    .append('g')
    .attr('class', 'lines')
    .style('transition', 'opacity 0.15s ease');
  const linkEls = lines
    .selectAll('path')
    .data(layout.links)
    .join('path')
    .attr('d', (d) => linkPath(layout, d))
    .attr('fill', 'none')
    .attr('stroke', linkColor)
    .attr('stroke-opacity', baseOpacity)
    .attr('stroke-width', 0.75);
  motion(linkEls, 'link', { i: (d) => Math.round(Math.min(d.a.angle, d.b.angle) * 1000), d: 300, key: (d) => d.id });

  const focused = svg.append('g').attr('class', 'focus').attr('pointer-events', 'none');

  // Wide transparent strokes, so a hairline is easy to hit.
  svg
    .append('g')
    .attr('class', 'link-hits')
    .selectAll<SVGPathElement, NetworkLink>('path')
    .data(layout.links)
    .join('path')
    .attr('d', (d) => linkPath(layout, d))
    .attr('fill', 'none')
    .attr('stroke', 'transparent')
    .attr('stroke-width', 6)
    .style('cursor', 'pointer')
    .on('mouseenter', (event: MouseEvent, d) => {
      hover = { kind: 'link', id: d.id };
      apply();
      onHover?.({ kind: 'link', link: d, share: formatChordShare(d.value, d.a.total), event });
    })
    .on('mousemove', (event: MouseEvent, d) =>
      onHover?.({ kind: 'link', link: d, share: formatChordShare(d.value, d.a.total), event }),
    )
    .on('mouseleave', () => {
      hover = null;
      apply();
      onLeave?.();
    })
    .on('click', (event: MouseEvent, d) => toggle(event, { kind: 'link', id: d.id }));

  const barWidth = (node: NetworkNode): number =>
    Math.max(0.8, Math.min(9, node.halfSlot * 2 * layout.radius * 0.72));
  const bars = svg
    .append('g')
    .attr('class', 'bars')
    .selectAll<SVGLineElement, NetworkNode>('line')
    .data(nodes)
    .join('line')
    .each(function (d) {
      const barMax = d.side === 'a' ? layout.barMaxA : layout.barMaxB;
      const length = barMax > 0 ? Math.max(1.5, (d.bar / barMax) * layout.barMax) : 1.5;
      const from = polar(layout.cx, layout.cy, layout.radius + 2, d.angle);
      const to = polar(layout.cx, layout.cy, layout.radius + 2 + length, d.angle);
      select(this).attr('x1', from.x).attr('y1', from.y).attr('x2', to.x).attr('y2', to.y);
    })
    .attr('stroke', (d) => (d.side === 'a' && !d.isOther ? colorFor(d.category) : ink.gridStroke))
    .style('transition', 'opacity 0.15s ease');
  motion(bars, 'draw', { i: (d) => Math.round(d.angle * 1000), d: 0, dur: 520, key: (d) => d.key });

  const labels = svg.append('g').attr('class', 'labels').attr('pointer-events', 'none');
  const centre = svg.append('text').attr('class', 'centre').attr('text-anchor', 'middle').attr('pointer-events', 'none');
  motion(labels, 'label');
  motion(centre, 'label', { i: 1 });


  const reach = layout.showLabels
    ? layout.labelRadius + 120
    : layout.radius + layout.barMax + 10;
  const outer = Math.min(reach, Math.min(layout.width, layout.height) / 2);
  svg
    .append('g')
    .attr('class', 'hits')
    .selectAll<SVGPathElement, NetworkNode>('path')
    .data(nodes)
    .join('path')
    .attr('d', (d) => wedgePath(layout.cx, layout.cy, layout.radius * 0.9, outer, d.angle, d.halfSlot))
    .attr('fill', 'transparent')
    .style('cursor', 'pointer')
    .on('mouseenter', (event: MouseEvent, d) => {
      hover = { kind: 'node', key: d.key };
      apply();
      onHover?.({ kind: 'node', node: d, event });
    })
    .on('mousemove', (event: MouseEvent, d) => onHover?.({ kind: 'node', node: d, event }))
    .on('mouseleave', () => {
      hover = null;
      apply();
      onLeave?.();
    })
    .on('click', (event: MouseEvent, d) => toggle(event, { kind: 'node', key: d.key }));

  function toggle(event: MouseEvent, next: Focus): void {
    event.stopPropagation();
    const same =
      !!held &&
      !!next &&
      held.kind === next.kind &&
      (held.kind === 'node' ? held.key === (next as typeof held).key : held.id === (next as typeof held).id);
    held = same ? null : next;
    apply();
  }

  function apply(): void {
    const now = focus();
    const node = now?.kind === 'node' ? (nodes.find((n) => n.key === now.key) ?? null) : null;
    const link = now?.kind === 'link' ? (layout.links.find((l) => l.id === now.id) ?? null) : null;
    const neighbours = node ? layout.neighbours.get(node.key) : undefined;

    const inFocus = (n: NetworkNode): boolean =>
      link ? link.a === n || link.b === n : !node || n === node || !!neighbours?.has(n.key);
    const named = (n: NetworkNode): boolean => node === n || link?.a === n || link?.b === n;

    lines.attr('opacity', now ? DIM : 1);

    const shown = link ? [link] : node ? layout.links.filter((l) => l.a === node || l.b === node) : [];
    focused
      .selectAll('path')
      .data(shown, (d) => (d as NetworkLink).id)
      .join('path')
      .attr('d', (d) => linkPath(layout, d))
      .attr('fill', 'none')
      .attr('stroke', linkColor)
      .attr('stroke-opacity', 0.9)
      .attr('stroke-width', link ? 2 : 1.25);

    bars
      .attr('stroke-width', (d) => (named(d) ? Math.max(2, barWidth(d)) : barWidth(d)))
      .attr('opacity', (d) => (inFocus(d) ? 1 : DIM));

    // Names at the rim when they fit; otherwise only on what is in focus.
    const wanted = layout.showLabels ? nodes : nodes.filter(named);
    labels
      .selectAll<SVGTextElement, NetworkNode>('text')
      .data(wanted, (d) => d.key)
      .join('text')
      .each(function (d) {
        const inside = !layout.showLabels;
        const at = polar(layout.cx, layout.cy, inside ? layout.radius - 6 : layout.labelRadius, d.angle);
        const flip = d.angle > Math.PI;
        const rotate = (d.angle * 180) / Math.PI - 90 + (flip ? 180 : 0);
        const text = layout.showLabels ? truncateChordLabel(d.name, layout.maxLabelChars) : d.name;
        select(this)
          .attr('x', at.x)
          .attr('y', at.y)
          .attr('dy', '0.33em')
          .attr('font-size', layout.fontSize)
          .attr('font-weight', named(d) ? 600 : 400)
          .attr('fill', theme.text)
          .attr('opacity', inFocus(d) ? 1 : DIM)
          .attr('text-anchor', flip !== inside ? 'end' : 'start')
          .attr('transform', `rotate(${rotate} ${at.x} ${at.y})`)
          // A name inside the circle is drawn over lines, so it gets a halo.
          .attr('stroke', inside ? halo : 'none')
          .attr('stroke-width', 3)
          .attr('paint-order', 'stroke')
          .text(text);
      });

    drawCentre(link, node);
  }

  function drawCentre(link: NetworkLink | null, node: NetworkNode | null): void {
    centre.selectAll('tspan').remove();
    if (layout.radius < 60) return;
    const x = layout.cx;
    const y = layout.cy;
    const roomy = layout.radius >= 90;
    const chars = Math.max(6, Math.floor((layout.radius * 1.5) / 7.5));
    const line = (dy: number, size: number, weight: number | null, fill: string, text: string) =>
      centre
        .append('tspan')
        .attr('x', x)
        .attr('y', y + dy)
        .attr('font-size', size)
        .attr('font-weight', weight)
        .attr('fill', fill)
        .attr('display', size === 11 && !roomy ? 'none' : null)
        .text(text);
    centre.attr('stroke', halo).attr('stroke-width', 4).attr('paint-order', 'stroke');

    if (link) {
      line(-6, 13, 600, theme.text, truncateChordLabel(`${link.a.name} → ${link.b.name}`, chars));
      line(12, 11, null, theme.textMuted, `${formatChordCount(link.value)} ${truncateChordLabel(valueLabel || 'Value', 20)}`);
      return;
    }
    if (node) {
      const category = node.side === 'a' && node.category && !node.isOther ? `${node.category} · ` : '';
      line(-6, 14, 600, theme.text, truncateChordLabel(node.name, chars));
      line(
        12,
        11,
        null,
        theme.textMuted,
        `${category}${formatChordCount(node.total)} · ${node.connections} ${node.connections === 1 ? 'connection' : 'connections'}`,
      );
      return;
    }
    const count = layout.links.length;
    line(-6, 14, 600, theme.text, `${formatChordCount(count)} ${count === 1 ? 'connection' : 'connections'}`);
    line(
      12,
      11,
      null,
      theme.textMuted,
      `${layout.nodesA.length} ${truncateChordLabel(sourceLabel || 'A', 16)} · ${layout.nodesB.length} ${truncateChordLabel(targetLabel || 'B', 16)}`,
    );
  }

  apply();
}

