import type {
  ChordFlowFusePayload,
  ChordFlowGraphPayload,
  ChordFlowInput,
  ChordFlowLinkDatum,
  ChordFlowModel,
} from './types.js';

/** Past this many source–target pairs the chart keeps the largest. */
export const MAX_CHORD_LINKS = 1500;

function emptyModel(overrides: Partial<ChordFlowModel> = {}): ChordFlowModel {
  return {
    links: [],
    sources: [],
    targets: [],
    sourceLabel: '',
    targetLabel: '',
    valueLabel: '',
    colors: [],
    ...overrides,
  };
}

function firstKey(value: string | string[] | null | undefined): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : '';
  return typeof value === 'string' ? value : '';
}

function capitalize(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : '';
}

type Labels = Pick<ChordFlowModel, 'sourceLabel' | 'targetLabel' | 'valueLabel'>;

/**
 * Folds repeated pairs into one flow and drops what cannot be drawn
 * (blank names, zero or negative values). Sources and targets keep the order
 * the data first names them.
 */
function buildModel(links: ChordFlowLinkDatum[], labels: Labels, colors: string[]): ChordFlowModel {
  const pairs = new Map<string, ChordFlowLinkDatum>();
  const sources = new Set<string>();
  const targets = new Set<string>();

  for (const link of links) {
    if (!link.source || !link.target || !Number.isFinite(link.value) || link.value <= 0) continue;
    sources.add(link.source);
    targets.add(link.target);
    const key = `${link.source}\0${link.target}`;
    const pair = pairs.get(key);
    if (pair) pair.value += link.value;
    else pairs.set(key, { ...link });
  }

  let merged = [...pairs.values()];
  if (!merged.length) return emptyModel({ ...labels, colors });

  if (merged.length > MAX_CHORD_LINKS) {
    merged = merged.sort((a, b) => b.value - a.value).slice(0, MAX_CHORD_LINKS);
    const kept = {
      sources: new Set(merged.map((l) => l.source)),
      targets: new Set(merged.map((l) => l.target)),
    };
    return {
      links: merged,
      sources: [...sources].filter((name) => kept.sources.has(name)),
      targets: [...targets].filter((name) => kept.targets.has(name)),
      ...labels,
      colors,
    };
  }

  return { links: merged, sources: [...sources], targets: [...targets], ...labels, colors };
}

function normalizeFuse(payload: ChordFlowFusePayload): ChordFlowModel {
  const rows = payload.data ?? [];
  const details = payload.axisDetails ?? undefined;
  const custom = payload.palette?.customColors ?? undefined;
  const colors = custom?.length ? custom.map((c) => c.hex) : [];

  const arrangeBy = payload.arrangeBy ?? [];
  const sourceKey = firstKey(payload.xAxe) || arrangeBy[0] || '';
  const valueKey = firstKey(payload.yAxe) || payload.display?.[0] || '';
  let targetKey = firstKey(payload.groupBy) || arrangeBy[1] || '';
  if (!targetKey) {
    targetKey =
      Object.keys(rows[0] ?? {}).find((key) => key !== sourceKey && key !== valueKey) ?? '';
  }

  const labels: Labels = {
    sourceLabel: details?.[sourceKey]?.label || capitalize(sourceKey),
    targetLabel: details?.[targetKey]?.label || capitalize(targetKey),
    valueLabel: details?.[valueKey]?.label || capitalize(valueKey),
  };
  if (!rows.length || !sourceKey || !targetKey) return emptyModel({ ...labels, colors });

  const links = rows.map((row) => ({
    source: String(row[sourceKey] ?? ''),
    target: String(row[targetKey] ?? ''),
    // Without a measure every row counts once.
    value: valueKey ? Number(row[valueKey]) : 1,
  }));
  return buildModel(links, labels, colors);
}

function normalizeGraph(payload: ChordFlowGraphPayload): ChordFlowModel {
  const links = (payload.links ?? []).map((link) => ({
    source: String(link.source ?? ''),
    target: String(link.target ?? ''),
    value: Number(link.value),
  }));
  return buildModel(
    links,
    {
      sourceLabel: payload.sourceLabel ?? '',
      targetLabel: payload.targetLabel ?? '',
      valueLabel: payload.valueLabel ?? '',
    },
    [],
  );
}

/** Normalize FuseDash widget or chat payloads into chord flows. */
export function normalizeChordFlowData(input: ChordFlowInput | null | undefined): ChordFlowModel {
  if (!input) return emptyModel();
  if (Array.isArray(input)) return normalizeGraph({ links: input });
  if ('links' in input && Array.isArray(input.links)) return normalizeGraph(input);
  if ('data' in input && Array.isArray(input.data)) return normalizeFuse(input);
  return emptyModel();
}
