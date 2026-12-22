import type {
  AdvancedSankeyColumn,
  AdvancedSankeyDimension,
  AdvancedSankeyFilters,
  AdvancedSankeyFusePayload,
  AdvancedSankeyGraphPayload,
  AdvancedSankeyInput,
  AdvancedSankeyLinkDatum,
  AdvancedSankeyModel,
  AdvancedSankeyNodeDatum,
} from './types.js';

/** Hard mark cap for chat: denser payloads keep their highest-value links. */
export const MAX_ADVANCED_SANKEY_LINKS = 1500;

const EMPTY: AdvancedSankeyModel = {
  columns: [],
  nodes: [],
  links: [],
  valueLabel: '',
  dimensions: [],
  circular: false,
  droppedLinks: 0,
};

function emptyModel(overrides: Partial<AdvancedSankeyModel> = {}): AdvancedSankeyModel {
  return { ...EMPTY, columns: [], nodes: [], links: [], dimensions: [], ...overrides };
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

interface RawNode {
  id: string;
  label: string;
  column: number | null;
  muted: boolean;
}

/** Longest-path depth per node, or `null` when the links loop back. */
function depths(ids: string[], links: AdvancedSankeyLinkDatum[]): Map<string, number> | null {
  const out = new Map<string, string[]>();
  const indegree = new Map<string, number>(ids.map((id) => [id, 0]));
  for (const link of links) {
    (out.get(link.source) ?? out.set(link.source, []).get(link.source)!).push(link.target);
    indegree.set(link.target, (indegree.get(link.target) ?? 0) + 1);
  }
  const depth = new Map<string, number>(ids.map((id) => [id, 0]));
  const queue = ids.filter((id) => !indegree.get(id));
  let seen = 0;
  while (queue.length) {
    const id = queue.shift()!;
    seen += 1;
    for (const next of out.get(id) ?? []) {
      depth.set(next, Math.max(depth.get(next) ?? 0, (depth.get(id) ?? 0) + 1));
      const left = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, left);
      if (!left) queue.push(next);
    }
  }
  return seen === ids.length ? depth : null;
}

function build(
  rawNodes: RawNode[],
  rawLinks: Array<{ source: string; target: string; value: number; muted?: boolean }>,
  meta: {
    valueLabel: string;
    dimensions: AdvancedSankeyDimension[];
    columnHints: Array<{ dimension?: string; label?: string }>;
  },
): AdvancedSankeyModel {
  const known = new Set(rawNodes.map((n) => n.id));
  let links = rawLinks
    .filter(
      (l) =>
        known.has(l.source) &&
        known.has(l.target) &&
        l.source !== l.target &&
        Number.isFinite(l.value) &&
        l.value > 0,
    )
    .map((l) => ({ source: l.source, target: l.target, value: l.value, muted: Boolean(l.muted) }));

  let droppedLinks = 0;
  if (links.length > MAX_ADVANCED_SANKEY_LINKS) {
    droppedLinks = links.length - MAX_ADVANCED_SANKEY_LINKS;
    links = links.sort((a, b) => b.value - a.value).slice(0, MAX_ADVANCED_SANKEY_LINKS);
  }
  if (!links.length) return emptyModel({ valueLabel: meta.valueLabel, dimensions: meta.dimensions });

  const used = new Set(links.flatMap((l) => [l.source, l.target]));
  const kept = rawNodes.filter((n) => used.has(n.id));
  const depth = depths(
    kept.map((n) => n.id),
    links,
  );
  if (!depth) return emptyModel({ valueLabel: meta.valueLabel, dimensions: meta.dimensions, circular: true });

  const into = new Map<string, number>();
  const outOf = new Map<string, number>();
  for (const l of links) {
    outOf.set(l.source, (outOf.get(l.source) ?? 0) + l.value);
    into.set(l.target, (into.get(l.target) ?? 0) + l.value);
  }

  // Columns are never left empty in the middle: a gap would draw a blank slot.
  const placed = kept.map((n) => ({ n, column: n.column ?? depth.get(n.id) ?? 0 }));
  const used_columns = [...new Set(placed.map((p) => p.column))].sort((a, b) => a - b);
  const remap = new Map(used_columns.map((c, i) => [c, i]));

  const nodes: AdvancedSankeyNodeDatum[] = placed.map(({ n, column }) => ({
    id: n.id,
    label: n.label,
    column: remap.get(column) ?? 0,
    value: Math.max(into.get(n.id) ?? 0, outOf.get(n.id) ?? 0),
    share: 0,
    muted: n.muted,
  }));
  const totals = new Map<number, number>();
  for (const n of nodes) totals.set(n.column, (totals.get(n.column) ?? 0) + n.value);
  for (const n of nodes) n.share = (totals.get(n.column) ?? 0) > 0 ? n.value / (totals.get(n.column) ?? 1) : 0;

  const mutedIds = new Set(nodes.filter((n) => n.muted).map((n) => n.id));
  for (const l of links) if (mutedIds.has(l.target)) l.muted = true;

  const columns: AdvancedSankeyColumn[] = used_columns.map((original, index) => {
    const hint = meta.columnHints[original] ?? {};
    const dimension = hint.dimension ?? '';
    const label =
      hint.label ?? meta.dimensions.find((d) => d.value === dimension)?.label ?? (capitalize(dimension) || `Column ${index + 1}`);
    return {
      index,
      dimension,
      label,
      filterOptions: nodes.filter((n) => n.column === index).map((n) => n.label),
    };
  });

  return {
    columns,
    nodes,
    links,
    valueLabel: meta.valueLabel,
    dimensions: meta.dimensions,
    circular: false,
    droppedLinks,
  };
}

function normalizeGraph(payload: AdvancedSankeyGraphPayload): AdvancedSankeyModel {
  const links = (payload.links ?? [])
    .map((l) => ({ ...l, source: String(l.source ?? ''), target: String(l.target ?? ''), value: Number(l.value) }))
    .filter((l) => l.source && l.target);

  const declared = new Map((payload.nodes ?? []).map((n) => [String(n.id), n]));
  const ids = [...new Set([...declared.keys(), ...links.flatMap((l) => [l.source, l.target])])];
  const nodes: RawNode[] = ids.map((id) => {
    const d = declared.get(id);
    return {
      id,
      label: d?.label ?? id,
      column: Number.isInteger(d?.column) ? (d!.column as number) : null,
      muted: Boolean(d?.muted),
    };
  });

  return build(nodes, links, {
    valueLabel: payload.valueLabel ?? '',
    dimensions: (payload.dimensions ?? []).map((d) => ({ value: d.value, label: d.label ?? capitalize(d.value) })),
    columnHints: payload.columns ?? [],
  });
}

function normalizeFuse(payload: AdvancedSankeyFusePayload): AdvancedSankeyModel {
  const rows = payload.data ?? [];
  const keys = (payload.arrangeBy ?? []).filter((k) => typeof k === 'string' && k);
  const valueKey = payload.display?.[0] ?? '';
  const details = payload.axisDetails ?? {};
  const muted = new Set((payload.mutedValues ?? []).map(String));
  const dimensions = keys.map((k) => ({ value: k, label: details[k]?.label || capitalize(k) }));
  const valueLabel = details[valueKey]?.label || capitalize(valueKey);
  const columnHints = keys.map((k, i) => ({ dimension: k, label: dimensions[i].label }));

  if (!rows.length || keys.length < 2 || !valueKey) return emptyModel({ valueLabel, dimensions });

  const nodes = new Map<string, RawNode>();
  const pairs = new Map<string, { source: string; target: string; value: number }>();
  const node = (column: number, raw: unknown): string | null => {
    const label = String(raw ?? '').trim();
    if (!label) return null;
    const id = `${column}:${label}`;
    if (!nodes.has(id)) nodes.set(id, { id, label, column, muted: muted.has(label) });
    return id;
  };

  for (const row of rows) {
    const value = Number(row[valueKey]);
    if (!Number.isFinite(value) || value <= 0) continue;
    for (let i = 0; i < keys.length - 1; i += 1) {
      const source = node(i, row[keys[i]]);
      const target = node(i + 1, row[keys[i + 1]]);
      if (!source || !target) continue;
      const pair = `${source}>${target}`;
      const hit = pairs.get(pair);
      if (hit) hit.value += value;
      else pairs.set(pair, { source, target, value });
    }
  }

  return build([...nodes.values()], [...pairs.values()], { valueLabel, dimensions, columnHints });
}

/** Normalize FuseDash widget or chat payloads into a column Sankey graph. */
export function normalizeAdvancedSankeyData(input: AdvancedSankeyInput | null | undefined): AdvancedSankeyModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeGraph({ links: input });
  if ('links' in input && Array.isArray(input.links)) return normalizeGraph(input);
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input);
  return emptyModel();
}

/**
 * Narrow the graph to the nodes the header filters keep. A filter on column N
 * keeps only the flows touching the chosen node in N; the other columns then
 * show what is left, and their shares are recomputed.
 */
export function applyColumnFilters(model: AdvancedSankeyModel, filters: AdvancedSankeyFilters): AdvancedSankeyModel {
  const active = Object.entries(filters).filter(([, label]) => label);
  if (!active.length || !model.links.length) return model;

  const byId = new Map(model.nodes.map((n) => [n.id, n]));
  let links = model.links;
  for (const [column, label] of active) {
    const col = Number(column);
    links = links.filter((l) => {
      for (const end of [byId.get(l.source), byId.get(l.target)]) {
        if (end && end.column === col && end.label !== label) return false;
      }
      return true;
    });
  }
  if (!links.length) return { ...model, nodes: [], links: [] };

  const used = new Set(links.flatMap((l) => [l.source, l.target]));
  const into = new Map<string, number>();
  const outOf = new Map<string, number>();
  for (const l of links) {
    outOf.set(l.source, (outOf.get(l.source) ?? 0) + l.value);
    into.set(l.target, (into.get(l.target) ?? 0) + l.value);
  }
  const nodes = model.nodes
    .filter((n) => used.has(n.id))
    .map((n) => ({ ...n, value: Math.max(into.get(n.id) ?? 0, outOf.get(n.id) ?? 0) }));
  const totals = new Map<number, number>();
  for (const n of nodes) totals.set(n.column, (totals.get(n.column) ?? 0) + n.value);
  for (const n of nodes) n.share = (totals.get(n.column) ?? 0) > 0 ? n.value / (totals.get(n.column) ?? 1) : 0;
  return { ...model, nodes, links };
}
