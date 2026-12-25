import { describe, expect, it } from 'vitest';

import { areaAndBars, boxesAndLine, bubblesAndLines, linesAndBars, scatterAndArea, scatterAndHistogram, scatterAndLines } from '../../../stories/fixtures/combined.js';
import { useSeriesMode } from '../../../utils/fuse-palette.js';
import { normalizeCombinedData, type CombinedLayerInput, type CombinedPayload } from '../lib/index.js';

const rows = [
  { month: 'Jan', sales: 10, costs: 4, region: 'North' },
  { month: 'Jan', sales: 20, costs: 6, region: 'South' },
  { month: 'Feb', sales: 30, costs: 8, region: 'North' },
];

const read = (layers: CombinedLayerInput[] | undefined, extra: Partial<CombinedPayload> = {}) =>
  normalizeCombinedData({ xAxe: ['month'], layers, data: rows, ...extra });

describe('normalizeCombinedData', () => {
  it.each([
    ['linesAndBars', linesAndBars, 'category', ['line', 'line', 'bar', 'area', 'box']],
    ['areaAndBars', areaAndBars, 'category', ['area', 'bar', 'bar', 'line', 'box']],
    ['boxesAndLine', boxesAndLine, 'category', ['box', 'line', 'bar', 'area']],
    ['scatterAndLines', scatterAndLines, 'number', ['scatter', 'scatter', 'line', 'line', 'histogram', 'area', 'bubble', 'bubble']],
    ['bubblesAndLines', bubblesAndLines, 'number', ['bubble', 'bubble', 'line', 'line', 'histogram', 'area', 'scatter', 'scatter']],
    ['scatterAndHistogram', scatterAndHistogram, 'number', ['scatter', 'scatter', 'histogram', 'line', 'line', 'area', 'bubble', 'bubble']],
    ['scatterAndArea', scatterAndArea, 'number', ['scatter', 'area', 'histogram', 'line', 'line', 'bubble']],
  ])('reads every layer of the %s fixture', (_name, payload, xKind, types) => {
    const model = normalizeCombinedData(payload);
    expect(model.xKind).toBe(xKind);
    expect(model.series.map((s) => s.type)).toEqual(types);
    expect(model.skipped).toEqual([]);
  });

  it('adds up bars and averages lines that share a position, unless told otherwise', () => {
    const model = read([
      { type: 'bar', field: 'sales' },
      { type: 'line', field: 'sales' },
      { type: 'line', field: 'sales', aggregate: 'sum' },
    ]);
    expect(model.series.map((s) => s.points[0].y)).toEqual([30, 15, 30]);
  });

  it('treats an empty cell as a gap, not a zero', () => {
    const model = read([{ type: 'line', field: 'sales' }], {
      data: [{ month: 'Jan', sales: 5 }, { month: 'Feb', sales: null }, { month: 'Mar', sales: '' }, { month: 'Apr', sales: 0 }],
    });
    expect(model.series[0].points).toEqual([{ x: 'Jan', y: 5 }, { x: 'Apr', y: 0 }]);
  });

  it('names the layers the axis cannot hold; the first that needs a kind decides', () => {
    const layers: CombinedLayerInput[] = [
      { type: 'line', field: 'sales' },
      { type: 'bar', field: 'sales' },
      { type: 'histogram', field: 'sales' },
    ];
    expect(read(layers)).toMatchObject({ xKind: 'category', skipped: ['histogram'] });
    const forced = read(layers, { xType: 'number', xAxe: 'costs' });
    expect(forced.skipped).toEqual(['bar']);
    expect(forced.series.map((s) => s.type)).toEqual(['line', 'histogram']);
  });

  it('gives a group one colour in every layer', () => {
    const model = normalizeCombinedData({
      xAxe: 'x',
      layers: [
        { type: 'scatter', field: 'y', groupBy: 'g' },
        { type: 'line', field: 'y', groupBy: 'g' },
      ],
      data: [{ x: 1, y: 1, g: 'a' }, { x: 2, y: 2, g: 'b' }],
    });
    const [dotsA, dotsB, lineA, lineB] = model.series;
    expect([lineA.color, lineB.color]).toEqual([dotsA.color, dotsB.color]);
    expect(dotsA.color).not.toBe(dotsB.color);
    expect(dotsA.marker).not.toBe(dotsB.marker);
  });

  it('reads a bubble’s size, the value itself without one, and leaves out a row with no size', () => {
    const data = [{ x: 1, y: 5, n: 9 }, { x: 2, y: 6, n: null }, { x: 3, y: 7, n: -4 }];
    const [sized, plain, dots] = normalizeCombinedData({
      xAxe: 'x',
      layers: [{ type: 'bubble', field: 'y', size: 'n' }, { type: 'bubble', field: 'y' }, { type: 'scatter', field: 'y', size: 'n' }],
      data,
    }).series;
    expect(sized).toMatchObject({ sizeField: 'n', points: [{ x: 1, y: 5, size: 9 }, { x: 3, y: 7, size: -4 }] });
    expect([plain.sizeField, plain.points.map((p) => p.size)]).toEqual(['y', [5, 6, 7]]);
    expect([dots.sizeField, dots.points.length]).toEqual(['', 3]);
  });

  it('keeps automatic colours clear of the ones the payload asks for', () => {
    const colors = read([
      { type: 'line', field: 'sales' },
      { type: 'line', field: 'costs', color: 1 },
      { type: 'bar', field: 'sales', color: '#123456' },
    ]).series.map((s) => s.color);
    expect(new Set(colors).size).toBe(3);
    expect(colors[2]).toBe('#123456');
  });

  it('reads the colours of the mode it is given', () => {
    const payload: CombinedPayload = { xAxe: 'x', layers: [{ type: 'histogram' }, { type: 'line', field: 'x' }], data: [{ x: 1 }, { x: 2 }] };
    const light = normalizeCombinedData(payload).series.map((s) => s.color);
    const dark = useSeriesMode('dark', () => normalizeCombinedData(payload, 'dark')).series.map((s) => s.color);
    expect(dark[0]).not.toBe(light[0]);
    expect(dark[1]).not.toBe(light[1]);
  });

  it('works quartiles out from raw values, or reads them with the Box plot chart’s names', () => {
    const raw = normalizeCombinedData({
      xAxe: 'm',
      layers: [{ type: 'box', field: 'v' }],
      data: [1, 2, 3, 4, 5, 100].map((v) => ({ m: 'Jan', v })),
    }).series[0].boxes[0];
    expect(raw).toMatchObject({ low: 1, median: 3.5, high: 5, outliers: [100] });

    const given = normalizeCombinedData({
      xAxe: 'm',
      layers: [{ type: 'box', field: 'v' }],
      data: [{ m: 'Jan', q1: 2, median: 3, q3: 4, min: 0, max: 9, smallestNonOutlier: 1, biggestNonOutlier: 6, outliers: [9] }],
    }).series[0].boxes[0];
    expect(given).toEqual({ x: 'Jan', q1: 2, median: 3, q3: 4, low: 1, high: 6, outliers: [9] });
  });

  it('counts the horizontal field in a histogram, on the right axis', () => {
    const [series] = normalizeCombinedData({ xAxe: 'x', layers: [{ type: 'histogram', bins: 2 }], data: [1, 2, 3, 9].map((x) => ({ x })) }).series;
    expect(series.axis).toBe('right');
    expect(series.bins.map((b) => b.count)).toEqual([3, 1]);
  });

  it('reads a payload without layers as Area and bars does', () => {
    const model = read(undefined, { yAxe: ['costs', 'sales'], groupBy: ['region'] });
    expect(model.series.map((s) => [s.type, s.label])).toEqual([['area', 'costs'], ['bar', 'North'], ['bar', 'South']]);
  });

  it('orders categories by uniqueValues', () => {
    expect(read([{ type: 'line', field: 'sales' }], { uniqueValues: { month: ['Feb', 'Jan'] } }).categories).toEqual(['Feb', 'Jan']);
  });

  it.each([[null], [undefined], [[]], ['text'], [{}], [{ layers: 'no' }], [{ layers: [null, { type: 'pie' }], data: [] }], [{ data: [null, 3] }]])(
    'gives an empty model for %j',
    (input) => {
      expect(normalizeCombinedData(input as never).series).toEqual([]);
    },
  );
});
