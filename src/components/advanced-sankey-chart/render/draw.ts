import { sankey, type SankeyLink, type SankeyNode } from 'd3-sankey';
import { select } from 'd3-selection';
import { linkHorizontal } from 'd3-shape';

import { motion } from '../../../motion/tag.js';
import type { WidgetTheme } from '../../../types/index.js';
import { FD_SEQUENTIAL, hexWithAlpha } from '../../../utils/fusedash-visual.js';
import { formatShare, truncateLabel, type AdvancedSankeyModel } from '../lib/index.js';
import { formatAdvancedSankeyValue } from '../lib/format.js';

type NodeExtra = { id: string; label: string; column: number; value: number; share: number; muted: boolean };
type LinkExtra = { value: number; muted: boolean };
type LaidNode = SankeyNode<NodeExtra, LinkExtra>;
type LaidLink = SankeyLink<NodeExtra, LinkExtra>;

const MIN_WIDTH = 160;
const MIN_HEIGHT = 80;
/** Room above every node for its two-line caption (`Label` / `XX% · 284`). */
const CAPTION_HEIGHT = 30;
const NODE_WIDTH = 14;
/** Gap between a column's left edge and its node bars. */
const COLUMN_INSET = 4;

/** Palette the bars and ribbons resolve from. */
export const ADVANCED_SANKEY_ACCENT = FD_SEQUENTIAL[4];
export const ADVANCED_SANKEY_RIBBON = FD_SEQUENTIAL[1];
export const ADVANCED_SANKEY_MUTED = '#6B6B78';
export const ADVANCED_SANKEY_MUTED_RIBBON = '#9A9AA6';

export interface AdvancedSankeyLinkHover {
  sourceLabel: string;
  targetLabel: string;
  value: number;
  event: MouseEvent;
}

export interface AdvancedSankeyNodeHover {
  label: string;
  value: number;
  share: number;
  event: MouseEvent;
}

export interface RenderAdvancedSankeyOptions {
  model: AdvancedSankeyModel;
  width: number;
  height: number;
  theme: WidgetTheme;
  /** Node id whose flows start highlighted. */
  selectedNode?: string;
  onLinkHover?: (payload: AdvancedSankeyLinkHover) => void;
  onLinkLeave?: () => void;
  onNodeHover?: (payload: AdvancedSankeyNodeHover) => void;
  onNodeLeave?: () => void;
  onSelect?: (id: string | null) => void;
}

/** Left edge of each column slot, so the HTML headers can sit on the same grid. */
export function columnSlotWidth(width: number, columns: number): number {
  return columns > 0 ? width / columns : width;
}

/**
 * Column Sankey: node bars with a gradient fill, captioned above, joined by
 * translucent ribbons. Nodes stay on their column's slot (not d3-sankey's own
 * x), so the dimension pickers above line up with them.
 */
export function renderAdvancedSankeyChart(container: HTMLElement, options: RenderAdvancedSankeyOptions): void {
  const { model, width, height, theme, selectedNode = '', onLinkHover, onLinkLeave, onNodeHover, onNodeLeave, onSelect } = options;

  container.replaceChildren();
  const columnCount = model.columns.length;
  if (!model.links.length || columnCount < 2 || width < MIN_WIDTH || height < MIN_HEIGHT) return;

  const slot = columnSlotWidth(width, columnCount);
  const graph = sankey<NodeExtra, LinkExtra>()
    .nodeId((d) => d.id)
    .nodeWidth(NODE_WIDTH)
    .nodePadding(CAPTION_HEIGHT + 6)
    .nodeSort(null)
    .nodeAlign((node) => (node as LaidNode).column)
    .extent([
      [0, CAPTION_HEIGHT],
      [width, height - 4],
    ])({
    nodes: model.nodes.map((n) => ({ ...n })),
    links: model.links.map((l) => ({ ...l })),
  });

  // d3-sankey spreads columns edge to edge; pin each to its slot instead.
  for (const node of graph.nodes) {
    node.x0 = node.column * slot + COLUMN_INSET;
    node.x1 = node.x0 + NODE_WIDTH;
  }

  const ribbon = linkHorizontal<{ source: [number, number]; target: [number, number] }, [number, number]>();
  const linkViews = graph.links
    .map((entry, index) => {
      const link = entry as LaidLink;
      const source = link.source as LaidNode;
      const target = link.target as LaidNode;
      const path = ribbon({ source: [source.x1 ?? 0, link.y0 ?? 0], target: [target.x0 ?? 0, link.y1 ?? 0] });
      return path
        ? {
            key: `${source.id}>${target.id}#${index}`,
            order: source.column * 1e6 + (link.y0 ?? 0),
            path,
            width: Math.max(link.width ?? 0, 1),
            muted: link.muted,
            sourceId: source.id,
            targetId: target.id,
            sourceLabel: source.label,
            targetLabel: target.label,
            value: link.value,
          }
        : null;
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);
  if (!linkViews.length) return;

  const svg = select(container)
    .append('svg')
    .attr('width', width)
    .attr('height', height)
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet')
    .attr('role', 'img')
    .attr('aria-label', 'Advanced Sankey chart')
    .style('display', 'block')
    .style('font-family', theme.fontFamily);

  const defs = svg.append('defs');
  for (const muted of [false, true]) {
    const gradient = defs
      .append('linearGradient')
      .attr('id', `adv-sankey-${muted ? 'muted' : 'accent'}`)
      .attr('x1', 0)
      .attr('x2', 0)
      .attr('y1', 0)
      .attr('y2', 1);
    gradient.append('stop').attr('offset', '0%').attr('stop-color', muted ? ADVANCED_SANKEY_MUTED : ADVANCED_SANKEY_ACCENT);
    gradient
      .append('stop')
      .attr('offset', '100%')
      .attr('stop-color', muted ? ADVANCED_SANKEY_MUTED : ADVANCED_SANKEY_ACCENT)
      .attr('stop-opacity', 0.35);
  }

  const paths = svg
    .append('g')
    .attr('class', 'links')
    .selectAll<SVGPathElement, (typeof linkViews)[number]>('path')
    .data(linkViews)
    .join('path')
    .attr('d', (d) => d.path)
    .attr('fill', 'none')
    .attr('stroke-width', (d) => d.width)
    .style('transition', 'opacity 0.3s, stroke 0.3s');
  motion(paths, 'link', { i: (d) => d.order, d: 200, key: (d) => `${d.sourceId}>${d.targetId}` });

  const nodes = svg
    .append('g')
    .attr('class', 'nodes')
    .selectAll<SVGGElement, LaidNode>('g')
    .data(graph.nodes as LaidNode[])
    .join('g')
    .attr('class', 'node')
    .attr('data-id', (d) => d.id)
    .style('cursor', 'pointer');

  const bars = nodes
    .append('rect')
    .attr('x', (d) => d.x0 ?? 0)
    .attr('y', (d) => d.y0 ?? 0)
    .attr('width', NODE_WIDTH)
    .attr('height', (d) => Math.max((d.y1 ?? 0) - (d.y0 ?? 0), 1))
    .attr('fill', (d) => `url(#adv-sankey-${d.muted ? 'muted' : 'accent'})`);
  motion(bars, 'bar', { o: 'top', i: (d) => d.column * 1e6 + (d.y0 ?? 0), key: (d) => d.id });

  const captions = nodes
    .append('text')
    .attr('class', 'caption')
    .attr('x', (d) => d.x0 ?? 0)
    .attr('font-size', 11)
    .attr('fill', theme.text);
  captions
    .append('tspan')
    .attr('class', 'caption-label')
    .attr('x', (d) => d.x0 ?? 0)
    .attr('y', (d) => (d.y0 ?? 0) - 16)
    .text((d) => truncateLabel(d.label, Math.max(6, Math.floor((slot - 24) / 6.5))));
  captions
    .append('tspan')
    .attr('class', 'caption-meta')
    .attr('x', (d) => d.x0 ?? 0)
    .attr('y', (d) => (d.y0 ?? 0) - 4)
    .attr('font-size', 9)
    .attr('opacity', 0.65)
    .text((d) => `${formatShare(d.share)} · ${formatAdvancedSankeyValue(d.value)}`);
  motion(captions, 'label', { i: (d) => d.column * 1e6 + (d.y0 ?? 0), d: 600 });

  let selectedId: string | null = selectedNode && graph.nodes.some((n) => (n as LaidNode).id === selectedNode) ? selectedNode : null;
  let hoveredKey: string | null = null;

  const apply = (): void => {
    const active = selectedId
      ? new Set(linkViews.filter((v) => v.sourceId === selectedId || v.targetId === selectedId).map((v) => v.key))
      : null;
    paths
      .attr('opacity', (d) => {
        if (hoveredKey) return d.key === hoveredKey ? 1 : 0.45;
        return active && !active.has(d.key) ? 0.25 : 1;
      })
      .attr('stroke', (d) => {
        const base = d.muted ? ADVANCED_SANKEY_MUTED_RIBBON : ADVANCED_SANKEY_RIBBON;
        return active?.has(d.key) || d.key === hoveredKey ? base : hexWithAlpha(base, 60);
      });
    nodes.attr('opacity', (d) => {
      if (!active) return 1;
      return d.id === selectedId || linkViews.some((v) => active.has(v.key) && (v.sourceId === d.id || v.targetId === d.id)) ? 1 : 0.35;
    });
    captions.attr('font-weight', (d) => (d.id === selectedId ? 600 : 400));
  };

  const linkHover = (event: MouseEvent, d: (typeof linkViews)[number]): void =>
    onLinkHover?.({ sourceLabel: d.sourceLabel, targetLabel: d.targetLabel, value: d.value, event });

  paths
    .style('cursor', 'pointer')
    .on('mouseenter', (event: MouseEvent, d) => {
      hoveredKey = d.key;
      apply();
      linkHover(event, d);
    })
    .on('mousemove', linkHover)
    .on('mouseleave', () => {
      hoveredKey = null;
      apply();
      onLinkLeave?.();
    });

  nodes
    .on('click', (_event: MouseEvent, d) => {
      selectedId = selectedId === d.id ? null : d.id;
      apply();
      onSelect?.(selectedId);
    })
    .on('mouseenter', (event: MouseEvent, d) => onNodeHover?.({ label: d.label, value: d.value, share: d.share, event }))
    .on('mousemove', (event: MouseEvent, d) => onNodeHover?.({ label: d.label, value: d.value, share: d.share, event }))
    .on('mouseleave', () => onNodeLeave?.());

  apply();
}
