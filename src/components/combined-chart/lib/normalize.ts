import { axisFieldLabel } from '../../../utils/axis-units.js';
import { binValues, defaultBinCount, type ValueBin } from '../../../utils/bins.js';
import type { ChartMarkerShape } from '../../../utils/chart-formatting/types.js';
import { pickQualitativePalette, seriesInk } from '../../../utils/fuse-palette.js';
import {
  filterTruthyValues,
  firstField,
  isFuseWidgetPayload,
  resolveUniqueValuesOrder,
} from '../../../utils/fuse-widget.js';
import { boxOf } from './stats.js';
import type {
  CombinedBox,
  CombinedChartInput,
  CombinedLayerInput,
  CombinedLayerType,
  CombinedModel,
  CombinedPayload,
  CombinedPoint,
  CombinedSeries,
  CombinedXKind,
} from './types.js';

type Row = Record<string, unknown>;

/** Back to front: fills and counts behind, bars and boxes over them, bubbles, dots and lines on top. */
export const COMBINED_LAYER_TYPES: readonly CombinedLayerType[] = ['area', 'histogram', 'bar', 'box', 'bubble', 'scatter', 'line'];

/** The horizontal axis a layer type needs; lines and areas run along either. */
const NEEDS: Partial<Record<CombinedLayerType, CombinedXKind>> = {
  bar: 'category',
  box: 'category',
  bubble: 'number',
  scatter: 'number',
  histogram: 'number',
};

/** A histogram is the backdrop of the layers over it, so it is grey unless the payload colours it. */
const BACKDROP = { light: '#BDBCC8', dark: '#636279' } as const;

const MARKERS: ChartMarkerShape[] = ['circle', 'cross', 'triangle', 'square', 'rhombus'];

function emptyModel(): CombinedModel {
  return {
    xKind: 'category',
    xField: '',
    xLabel: '',
    categories: [],
    xExtent: [0, 1],
    series: [],
    skipped: [],
    axisDetails: {},
  };
}

/** A finite number, or null: an empty cell is a gap, not a zero. */
function numberOf(value: unknown): number | null {
  if (value == null || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

const textOf = (value: unknown): string => String(value ?? '').trim();

const isRow = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);

const rowsIn = (value: unknown): Row[] => (Array.isArray(value) ? value.filter(isRow) : []);

const isLayer = (value: unknown): value is CombinedLayerInput =>
  isRow(value) && COMBINED_LAYER_TYPES.includes(value.type as CombinedLayerType);

/**
 * Without `layers`, a payload reads as Area and bars does: the first value field is an area, every other one bars,
 * split by `groupBy`.
 */
function layersOf(input: CombinedPayload): CombinedLayerInput[] {
  if (Array.isArray(input.layers)) return input.layers.filter(isLayer);
  const fields = (Array.isArray(input.yAxe) ? input.yAxe : [input.yAxe]).map(textOf).filter(Boolean);
  const groupBy = firstField(input.groupBy);
  return fields.map((field, i) => (i === 0 ? { type: 'area', field } : { type: 'bar', field, groupBy }));
}

function xKindOf(input: CombinedPayload, layers: CombinedLayerInput[]): CombinedXKind {
  if (input.xType === 'category' || input.xType === 'number') return input.xType;
  return layers.map((layer) => NEEDS[layer.type]).find(Boolean) ?? 'category';
}

/** Rows that share a position become one point; a number axis is sorted, categories keep the axis order. */
function pointsOf(rows: Row[], xField: string, layer: CombinedLayerInput, xKind: CombinedXKind): CombinedPoint[] {
  const sums = new Map<string | number, { total: number; n: number }>();
  for (const row of rows) {
    const x = xKind === 'number' ? numberOf(row[xField]) : textOf(row[xField]);
    const y = numberOf(row[layer.field ?? '']);
    if (x === null || x === '' || y === null) continue;
    const at = sums.get(x) ?? { total: 0, n: 0 };
    sums.set(x, { total: at.total + y, n: at.n + 1 });
  }
  const mean = (layer.aggregate ?? (layer.type === 'bar' ? 'sum' : 'mean')) === 'mean';
  const points = [...sums].map(([x, { total, n }]) => ({ x, y: mean ? total / n : total }));
  return xKind === 'number' ? points.sort((a, b) => Number(a.x) - Number(b.x)) : points;
}

/** One point per row. With a size field, a row without a size is a gap too: there is nothing to draw it as. */
function dotsOf(rows: Row[], xField: string, field: string, sizeField = ''): CombinedPoint[] {
  return rows.flatMap((row) => {
    const x = numberOf(row[xField]);
    const y = numberOf(row[field]);
    if (x === null || y === null) return [];
    if (!sizeField) return [{ x, y }];
    const size = numberOf(row[sizeField]);
    return size === null ? [] : [{ x, y, size }];
  });
}

/** Boxes given as rows (`q1`, `median`, `q3` and the whisker ends), or worked out from the field's raw values. */
function boxesOf(rows: Row[], xField: string, field: string): CombinedBox[] {
  const given = rows.flatMap((row) => {
    const x = textOf(row[xField]);
    const q1 = numberOf(row.q1);
    const median = numberOf(row.median);
    const q3 = numberOf(row.q3);
    if (!x || q1 === null || median === null || q3 === null) return [];
    return {
      x,
      q1,
      median,
      q3,
      // the Box plot chart's names first, so its rows work here as they are
      low: numberOf(row.smallestNonOutlier) ?? numberOf(row.min) ?? q1,
      high: numberOf(row.biggestNonOutlier) ?? numberOf(row.max) ?? q3,
      outliers: Array.isArray(row.outliers) ? row.outliers.flatMap((v) => numberOf(v) ?? []) : [],
    };
  });
  if (given.length || !field) return given;
  const values = new Map<string, number[]>();
  for (const row of rows) {
    const x = textOf(row[xField]);
    const y = numberOf(row[field]);
    if (!x || y === null) continue;
    const list = values.get(x);
    if (list) list.push(y);
    else values.set(x, [y]);
  }
  return [...values].flatMap(([x, list]) => boxOf(x, list) ?? []);
}

/** Bins given as rows (`x0`, `x1`, `count`), or counted from the field's values. */
function binsOf(rows: Row[], field: string, count: number | undefined): ValueBin[] {
  const given = rows.flatMap((row) => {
    const x0 = numberOf(row.x0);
    const x1 = numberOf(row.x1);
    const n = numberOf(row.count);
    return x0 === null || x1 === null || n === null ? [] : [{ x0, x1, count: n }];
  });
  if (given.length) return given;
  const values = rows.flatMap((row) => numberOf(row[field]) ?? []);
  if (!values.length) return [];
  const requested = Number(count);
  const bins = Number.isFinite(requested) && requested >= 1 ? Math.min(200, requested) : defaultBinCount(values.length);
  return binValues(values, extentOf(values), bins);
}

function extentOf(values: number[]): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return min <= max ? [min, max] : [0, 1];
}

/** A drawable series before it has a colour. `colorKey`: series with the same key share one. */
interface Draft {
  series: Omit<CombinedSeries, 'color'>;
  colorKey: string;
  asked?: string | number;
}

/**
 * Colours: what the payload asks for, else the next step of the palette that nothing asks for. A group has one colour
 * in every layer, so a line and the dots it runs through match.
 */
function withColors(drafts: Draft[], mode: 'light' | 'dark'): CombinedSeries[] {
  const stepOf = (asked: string | number | undefined): number | null => {
    const n = asked === undefined || asked === '' ? NaN : Number(asked);
    return Number.isInteger(n) && n > 0 ? n : null;
  };
  const asked = new Map<string, string | number>();
  for (const d of drafts) if (d.asked !== undefined && d.asked !== '') asked.set(d.colorKey, d.asked);
  const taken = new Set([...asked.values()].map(stepOf).filter((n): n is number => n !== null));
  const steps = new Map<string, number>();
  let next = 1;
  for (const d of drafts) {
    if (d.series.type === 'histogram' || asked.has(d.colorKey) || steps.has(d.colorKey)) continue;
    while (taken.has(next)) next += 1;
    steps.set(d.colorKey, next);
    next += 1;
  }
  const palette = pickQualitativePalette(0, Math.max(1, ...taken, ...steps.values()));
  const colorOf = (d: Draft): string => {
    const own = asked.get(d.colorKey);
    const step = stepOf(own) ?? steps.get(d.colorKey);
    if (step !== undefined) return palette[(step - 1) % palette.length];
    return own === undefined ? BACKDROP[mode] : seriesInk(String(own), mode);
  };
  return drafts.map((d) => ({ ...d.series, color: colorOf(d) }));
}

/** Reads a combined chart payload. `mode` only picks the grey of an uncoloured histogram. */
export function normalizeCombinedData(input: CombinedChartInput, mode: 'light' | 'dark' = 'light'): CombinedModel {
  if (!isRow(input) || !(isFuseWidgetPayload(input) || Array.isArray((input as CombinedPayload).layers))) return emptyModel();
  const payload = input as CombinedPayload;
  const layers = layersOf(payload);
  const xField = firstField(payload.xAxe) ?? '';
  const xKind = xKindOf(payload, layers);
  const axisDetails = payload.axisDetails ?? {};
  const formatting = Array.isArray(payload.formatting) ? payload.formatting : [];
  const shapes = Array.isArray(payload.markers) ? payload.markers : [];
  const formatted = (key: string) => formatting.find((f) => String(f?.key) === key)?.color;

  const skipped = new Set<CombinedLayerType>();
  const drafts: Draft[] = [];
  let scatterSeries = 0;

  layers.forEach((layer, index) => {
    const needs = NEEDS[layer.type];
    if (needs && needs !== xKind) {
      skipped.add(layer.type);
      return;
    }
    const x = textOf(layer.x) || xField;
    const field = textOf(layer.field) || (layer.type === 'histogram' ? x : '');
    const sizeField = layer.type === 'bubble' ? textOf(layer.size) || field : '';
    const rows = rowsIn(layer.data ?? payload.data);
    // A histogram is one backdrop, so it is never split.
    const groupBy = layer.type === 'histogram' ? '' : textOf(layer.groupBy);
    const groups = groupBy
      ? filterTruthyValues(resolveUniqueValuesOrder(new Set(rows.map((r) => textOf(r[groupBy]))), payload.uniqueValues, groupBy))
      : [null];

    for (const group of groups) {
      const own = group === null ? rows : rows.filter((r) => textOf(r[groupBy]) === group);
      const points =
        layer.type === 'scatter' || layer.type === 'bubble'
          ? dotsOf(own, x, field, sizeField)
          : layer.type === 'box' || layer.type === 'histogram'
            ? []
            : pointsOf(own, x, { ...layer, field }, xKind);
      const boxes = layer.type === 'box' ? boxesOf(own, x, field) : [];
      const bins = layer.type === 'histogram' ? binsOf(own, field, layer.bins) : [];
      if (!points.length && !boxes.length && !bins.length) continue;

      const fallback =
        layer.type === 'histogram'
          ? `Count by ${axisFieldLabel(field, axisDetails)}`
          : field
            ? axisFieldLabel(field, axisDetails)
            : 'Distribution';
      const name = textOf(layer.label);
      const shape = shapes.find((m) => m?.key === (group ?? field))?.shape as ChartMarkerShape | undefined;
      const marker = shape ?? (layer.type === 'scatter' ? MARKERS[scatterSeries % MARKERS.length] : 'donut');
      if (layer.type === 'scatter') scatterSeries += 1;

      drafts.push({
        series: {
          id: `${index}-${layer.type}${group === null ? '' : `-${group}`}`,
          type: layer.type,
          axis: layer.axis === 'left' || layer.axis === 'right' ? layer.axis : layer.type === 'histogram' ? 'right' : 'left',
          label: group === null ? name || fallback : name ? `${name}, ${group}` : group,
          field,
          sizeField,
          marker,
          points,
          boxes,
          bins,
        },
        colorKey: group === null ? `layer ${index}` : `group ${groupBy} ${group}`,
        asked: group === null ? layer.color ?? formatted(field) : formatted(group),
      });
    }
  });

  const seen = drafts.flatMap(({ series }) => [...series.points.map((p) => String(p.x)), ...series.boxes.map((b) => b.x)]);
  const numbers = drafts.flatMap(({ series }) => [...series.points.map((p) => Number(p.x)), ...series.bins.flatMap((b) => [b.x0, b.x1])]);
  return {
    xKind,
    xField,
    xLabel: xField ? axisFieldLabel(xField, axisDetails) : '',
    categories: xKind === 'category' ? resolveUniqueValuesOrder(seen, payload.uniqueValues, xField) : [],
    xExtent: xKind === 'number' ? extentOf(numbers) : [0, 1],
    series: withColors(drafts, mode),
    skipped: [...skipped],
    axisDetails,
  };
}
