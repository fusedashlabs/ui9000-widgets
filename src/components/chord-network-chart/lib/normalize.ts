import type {
  ChordNetworkFusePayload,
  ChordNetworkGraphPayload,
  ChordNetworkInput,
  ChordNetworkLinkDatum,
  ChordNetworkModel,
  ChordNetworkNodeDatum,
} from './types.js';

/** Past this many pairs the chart keeps the largest. */
export const MAX_NETWORK_LINKS = 3000;

type Labels = Pick<
  ChordNetworkModel,
  'sourceLabel' | 'targetLabel' | 'valueLabel' | 'categoryLabel' | 'sourceMeasureLabel' | 'targetMeasureLabel'
>;

const NO_LABELS: Labels = {
  sourceLabel: '',
  targetLabel: '',
  valueLabel: '',
  categoryLabel: '',
  sourceMeasureLabel: '',
  targetMeasureLabel: '',
};

function emptyModel(labels: Labels = NO_LABELS, colors: string[] = []): ChordNetworkModel {
  return {
    sources: [],
    targets: [],
    links: [],
    categories: [],
    hasSourceMeasure: false,
    hasTargetMeasure: false,
    ...labels,
    colors,
  };
}

const keyAt = (value: string | string[] | null | undefined, index: number): string => {
  if (Array.isArray(value)) return typeof value[index] === 'string' ? value[index]! : '';
  return index === 0 && typeof value === 'string' ? value : '';
};

const capitalize = (text: string): string => (text ? text.charAt(0).toUpperCase() + text.slice(1) : '');

const measureOf = (value: unknown): number =>
  value === null || value === undefined || value === '' ? Number.NaN : Number(value);

function buildModel(links: ChordNetworkLinkDatum[], labels: Labels, colors: string[]): ChordNetworkModel {
  const sources = new Map<string, ChordNetworkNodeDatum>();
  const targets = new Map<string, ChordNetworkNodeDatum>();
  const pairs = new Map<string, { source: string; target: string; value: number }>();
  const categories = new Set<string>();

  const touch = (
    nodes: Map<string, ChordNetworkNodeDatum>,
    name: string,
    category: string,
    value: number,
    measure: number | undefined,
  ): void => {
    const node = nodes.get(name) ?? { name, category, total: 0, measure: 0, hasMeasure: false };
    node.total += value;
    if (measure !== undefined && Number.isFinite(measure)) {
      node.measure = node.hasMeasure ? Math.max(node.measure, measure) : measure;
      node.hasMeasure = true;
    }
    nodes.set(name, node);
  };

  for (const link of links) {
    if (!link.source || !link.target || !Number.isFinite(link.value) || link.value <= 0) continue;
    const category = link.category ?? '';
    if (category) categories.add(category);
    touch(sources, link.source, category, link.value, link.sourceMeasure);
    touch(targets, link.target, '', link.value, link.targetMeasure);
    const key = `${link.source}\0${link.target}`;
    const pair = pairs.get(key);
    if (pair) pair.value += link.value;
    else pairs.set(key, { source: link.source, target: link.target, value: link.value });
  }

  let merged = [...pairs.values()];
  if (!merged.length) return emptyModel(labels, colors);

  if (merged.length > MAX_NETWORK_LINKS) {
    merged = merged.sort((a, b) => b.value - a.value).slice(0, MAX_NETWORK_LINKS);
    const kept = { s: new Set(merged.map((l) => l.source)), t: new Set(merged.map((l) => l.target)) };
    for (const name of [...sources.keys()]) if (!kept.s.has(name)) sources.delete(name);
    for (const name of [...targets.keys()]) if (!kept.t.has(name)) targets.delete(name);
  }

  const nodes = [...sources.values()];
  return {
    sources: nodes,
    targets: [...targets.values()],
    links: merged,
    categories: [...categories],
    hasSourceMeasure: nodes.some((n) => n.hasMeasure),
    hasTargetMeasure: [...targets.values()].some((n) => n.hasMeasure),
    ...labels,
    colors,
  };
}

function normalizeFuse(payload: ChordNetworkFusePayload): ChordNetworkModel {
  const rows = payload.data ?? [];
  const details = payload.axisDetails ?? undefined;
  const custom = payload.palette?.customColors ?? undefined;
  const colors = custom?.length ? custom.map((c) => c.hex) : [];

  const sourceKey = keyAt(payload.xAxe, 0);
  const categoryKey = keyAt(payload.xAxe, 1);
  const targetKey = keyAt(payload.groupBy, 0);
  const valueKey = keyAt(payload.yAxe, 0);
  const sourceMeasureKey = keyAt(payload.yAxe, 1);
  const targetMeasureKey = keyAt(payload.yAxe, 2);

  const label = (key: string) => (key ? details?.[key]?.label || capitalize(key) : '');
  const labels: Labels = {
    sourceLabel: label(sourceKey),
    targetLabel: label(targetKey),
    valueLabel: label(valueKey),
    categoryLabel: label(categoryKey),
    sourceMeasureLabel: label(sourceMeasureKey),
    targetMeasureLabel: label(targetMeasureKey),
  };
  if (!rows.length || !sourceKey || !targetKey) return emptyModel(labels, colors);

  const links = rows.map((row) => ({
    source: String(row[sourceKey] ?? ''),
    target: String(row[targetKey] ?? ''),
    // Without a measure every row counts once.
    value: valueKey ? Number(row[valueKey]) : 1,
    category: categoryKey ? String(row[categoryKey] ?? '') : '',
    sourceMeasure: sourceMeasureKey ? measureOf(row[sourceMeasureKey]) : undefined,
    targetMeasure: targetMeasureKey ? measureOf(row[targetMeasureKey]) : undefined,
  }));
  return buildModel(links, labels, colors);
}

function normalizeGraph(payload: ChordNetworkGraphPayload): ChordNetworkModel {
  const links = (payload.links ?? []).map((link) => ({
    source: String(link.source ?? ''),
    target: String(link.target ?? ''),
    value: Number(link.value),
    category: link.category ? String(link.category) : '',
    sourceMeasure: link.sourceMeasure,
    targetMeasure: link.targetMeasure,
  }));
  return buildModel(
    links,
    {
      sourceLabel: payload.sourceLabel ?? '',
      targetLabel: payload.targetLabel ?? '',
      valueLabel: payload.valueLabel ?? '',
      categoryLabel: payload.categoryLabel ?? '',
      sourceMeasureLabel: payload.sourceMeasureLabel ?? '',
      targetMeasureLabel: payload.targetMeasureLabel ?? '',
    },
    [],
  );
}

/** Normalize FuseDash widget or chat payloads into a chord network. */
export function normalizeChordNetworkData(input: ChordNetworkInput | null | undefined): ChordNetworkModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeGraph({ links: input });
  if ('links' in input && Array.isArray(input.links)) return normalizeGraph(input);
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input);
  return emptyModel();
}
