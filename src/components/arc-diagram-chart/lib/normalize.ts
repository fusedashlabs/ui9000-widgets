import type {
  ArcDiagramFusePayload,
  ArcDiagramGraphPayload,
  ArcDiagramInput,
  ArcDiagramLinkDatum,
  ArcDiagramModel,
  ArcLink,
  ArcNode,
} from './types.js';

/** Past this many source → target pairs the chart keeps the heaviest (hit-testing loops over them on hover). */
export const MAX_ARC_LINKS = 20000;

type Labels = Pick<ArcDiagramModel, 'nodeLabel' | 'valueLabel' | 'groupLabel'>;

const NO_LABELS: Labels = { nodeLabel: '', valueLabel: '', groupLabel: '' };

function emptyModel(labels: Labels = NO_LABELS, colors: string[] = []): ArcDiagramModel {
  return { nodes: [], links: [], groups: [], maxDegree: 1, total: 0, weighted: false, ...labels, colors };
}

const keyAt = (value: string | string[] | null | undefined, index: number): string => {
  if (Array.isArray(value)) return typeof value[index] === 'string' ? value[index]! : '';
  return index === 0 && typeof value === 'string' ? value : '';
};

const capitalize = (text: string): string => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value).trim());

/**
 * Nodes go on the line grouped, groups in the order the data first names them and nodes in that order inside
 * their group, so the order of the rows sets the order of the line. A node takes the first group it is named with.
 */
function buildModel(rows: ArcDiagramLinkDatum[], weighted: boolean, labels: Labels, colors: string[]): ArcDiagramModel {
  const seen = new Map<string, { group: string; at: number }>();
  const pairs = new Map<string, { s: string; t: string; w: number }>();

  const note = (name: string, group: string): void => {
    const node = seen.get(name);
    if (!node) seen.set(name, { group, at: seen.size });
    else if (!node.group && group) node.group = group;
  };

  for (const row of rows) {
    const s = text(row.source);
    const t = text(row.target);
    const w = row.value === undefined ? 1 : Number(row.value);
    // a link to itself has no arc
    if (!s || !t || s === t || !Number.isFinite(w) || w <= 0) continue;
    const sourceGroup = text(row.sourceGroup);
    note(s, sourceGroup);
    note(t, text(row.targetGroup) || sourceGroup);
    const key = `${s}\0${t}`;
    const pair = pairs.get(key);
    if (pair) pair.w += w;
    else pairs.set(key, { s, t, w });
  }

  let merged = [...pairs.values()];
  if (!merged.length) return emptyModel(labels, colors);
  if (merged.length > MAX_ARC_LINKS) {
    merged = merged.sort((a, b) => b.w - a.w).slice(0, MAX_ARC_LINKS);
    const kept = new Set(merged.flatMap((p) => [p.s, p.t]));
    for (const name of [...seen.keys()]) if (!kept.has(name)) seen.delete(name);
  }

  const byAppearance = [...seen.entries()].sort((a, b) => a[1].at - b[1].at);
  // every group, the empty one included, so a node without a group still has a place in the order
  const order: string[] = [];
  for (const [, n] of byAppearance) if (!order.includes(n.group)) order.push(n.group);
  const rank = new Map(order.map((g, i) => [g, i]));

  const nodes: ArcNode[] = byAppearance
    .sort((a, b) => rank.get(a[1].group)! - rank.get(b[1].group)! || a[1].at - b[1].at)
    .map(([name, n], index) => ({ key: name, name, group: n.group, index, degree: 0, out: 0, in: 0 }));
  const indexOf = new Map(nodes.map((n) => [n.key, n.index]));

  const links: ArcLink[] = merged.map((p) => {
    const source = indexOf.get(p.s)!;
    const target = indexOf.get(p.t)!;
    return {
      source,
      target,
      weight: p.w,
      upward: rank.get(nodes[target]!.group)! < rank.get(nodes[source]!.group)!,
      span: Math.abs(target - source),
    };
  });
  for (const l of links) {
    nodes[l.source]!.out += l.weight;
    nodes[l.target]!.in += l.weight;
  }
  for (const n of nodes) n.degree = n.in + n.out;

  return {
    nodes,
    links,
    groups: order.filter(Boolean),
    maxDegree: Math.max(1, ...nodes.map((n) => n.degree)),
    total: links.reduce((sum, l) => sum + l.weight, 0),
    weighted,
    ...labels,
    colors,
  };
}

function normalizeFuse(payload: ArcDiagramFusePayload): ArcDiagramModel {
  const rows = payload.data ?? [];
  const details = payload.axisDetails ?? undefined;
  const custom = payload.palette?.customColors ?? undefined;
  const colors = custom?.length ? custom.map((c) => c.hex) : [];

  const sourceKey = keyAt(payload.xAxe, 0);
  const targetKey = keyAt(payload.xAxe, 1);
  const sourceGroupKey = keyAt(payload.xAxe, 2);
  const targetGroupKey = keyAt(payload.xAxe, 3) || sourceGroupKey;
  const weightKey = keyAt(payload.yAxe, 0);

  const label = (key: string) => (key ? details?.[key]?.label || capitalize(key) : '');
  const labels: Labels = { nodeLabel: label(sourceKey), valueLabel: label(weightKey), groupLabel: label(sourceGroupKey) };
  if (!rows.length || !sourceKey || !targetKey) return emptyModel(labels, colors);

  const links = rows.map((row) => {
    const raw = weightKey ? row[weightKey] : undefined;
    return {
      source: text(row[sourceKey]),
      target: text(row[targetKey]),
      // A weight field with an empty cell drops the row, as a value of 0 does; without the field every row counts once.
      value: weightKey ? (raw === null || raw === undefined || raw === '' ? Number.NaN : Number(raw)) : undefined,
      sourceGroup: sourceGroupKey ? text(row[sourceGroupKey]) : '',
      targetGroup: targetGroupKey ? text(row[targetGroupKey]) : '',
    };
  });
  return buildModel(links, Boolean(weightKey), labels, colors);
}

function normalizeGraph(payload: ArcDiagramGraphPayload): ArcDiagramModel {
  const links = (payload.links ?? []).map((link) => ({
    source: text(link?.source),
    target: text(link?.target),
    value: link?.value === undefined || link?.value === null ? undefined : Number(link.value),
    sourceGroup: text(link?.sourceGroup),
    targetGroup: text(link?.targetGroup),
  }));
  return buildModel(
    links,
    links.some((l) => l.value !== undefined),
    { nodeLabel: payload.nodeLabel ?? '', valueLabel: payload.valueLabel ?? '', groupLabel: payload.groupLabel ?? '' },
    [],
  );
}

/** Normalize FuseDash widget or chat payloads into the nodes and links of an arc diagram. */
export function normalizeArcDiagramData(input: ArcDiagramInput | null | undefined): ArcDiagramModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeGraph({ links: input });
  if ('links' in input && Array.isArray(input.links)) return normalizeGraph(input);
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input);
  return emptyModel();
}
