import { describe, expect, it } from 'vitest';

import { assignAxes, bubbleRadii, combinedTooltip, combinedYDomain, fitBubbles, normalizeCombinedData, type CombinedPayload } from '../lib/index.js';

const model = normalizeCombinedData({
  xAxe: 'x',
  layers: [
    { type: 'scatter', field: 'y' },
    { type: 'histogram', bins: 1 },
    { type: 'area', field: 'y' },
  ],
  axisDetails: { x: { label: 'Temperature', measure_unit: '°C' }, y: { label: 'Demand', measure_unit: 'GW' } },
  data: [{ x: 1, y: 40 }, { x: 2, y: 50 }],
} satisfies CombinedPayload);
const [scatter, histogram, area] = model.series;

describe('axes', () => {
  it('keeps a right axis only next to a left one', () => {
    expect([...assignAxes([scatter, histogram]).keys()]).toEqual(['left', 'right']);
    expect([...assignAxes([histogram]).entries()]).toEqual([['left', [histogram]]]);
    expect(assignAxes([]).size).toBe(0);
  });

  it('starts at zero only for layers drawn from zero', () => {
    expect(combinedYDomain([scatter])[0]).toBeGreaterThan(30);
    expect(combinedYDomain([scatter, area])).toEqual([0, 50]);
  });

  it('keeps a histogram behind other layers in the lower part of the plot', () => {
    expect(combinedYDomain([histogram])).toEqual([0, 2]);
    expect(combinedYDomain([histogram], true)[1]).toBeGreaterThan(3);
  });
});

describe('bubbles', () => {
  const [bubble] = normalizeCombinedData({
    xAxe: 'x',
    layers: [{ type: 'bubble', field: 'y', size: 'n' }],
    data: [{ x: 1, y: 1, n: 100 }, { x: 2, y: 2, n: 25 }, { x: 3, y: 3, n: 0 }],
  }).series;

  it('sizes them by area, never too small to see', () => {
    const radius = bubbleRadii([bubble], 20);
    expect([radius('n', 100), radius('n', 25), radius('n', -25), radius('n', 0)]).toEqual([20, 10, 10, 2]);
  });

  it('widens a domain until each is inside, without crossing zero', () => {
    const marks = [{ at: 10, r: 20 }, { at: 50, r: 5 }];
    const [low, high] = fitBubbles([10, 50], marks, 200);
    const px = (value: number) => ((value - low) / (high - low)) * 200;
    for (const { at, r } of marks) {
      expect(px(at) - r).toBeGreaterThanOrEqual(-1e-9);
      expect(px(at) + r).toBeLessThanOrEqual(200 + 1e-9);
    }
    expect(fitBubbles([0, 50], [{ at: 0, r: 20 }], 200)[0]).toBe(0);
    expect(fitBubbles([10, 50], [], 200)).toEqual([10, 50]);
    const [one, other] = fitBubbles([7, 7], [{ at: 7, r: 20 }], 200);
    expect(one < 7 && other > 7).toBe(true);
  });
});

describe('combinedTooltip', () => {
  it('adds a bubble’s size, unless it is the value itself', () => {
    const read = (size?: string) => {
      const bubbles = normalizeCombinedData({
        xAxe: 'x',
        layers: [{ type: 'bubble', field: 'y', size }],
        axisDetails: { n: { label: 'Imports', measure_unit: 'GW' } },
        data: [{ x: 1, y: 40, n: 6 }],
      });
      return combinedTooltip(bubbles, { kind: 'dot', series: bubbles.series[0], point: bubbles.series[0].points[0] }).rows;
    };
    expect(read('n')).toEqual([{ label: 'x', value: '1' }, { label: 'y', value: '40' }, { label: 'Imports', value: '6 GW' }]);
    expect(read()).toHaveLength(2);
  });

  it('reads one dot with its units', () => {
    expect(combinedTooltip(model, { kind: 'dot', series: scatter, point: scatter.points[0] })).toEqual({
      title: 'Demand',
      rows: [
        { label: 'Temperature', value: '1 °C' },
        { label: 'Demand', value: '40 GW' },
      ],
    });
  });

  it('reads every layer at a position', () => {
    const content = combinedTooltip(model, {
      kind: 'position',
      x: 2,
      values: [{ series: area, point: area.points[1] }, { series: histogram, bin: histogram.bins[0] }],
    });
    expect(content.title).toBe('2 °C');
    expect(content.rows).toEqual([
      { label: 'Demand', value: '50 GW' },
      { label: 'Count by Temperature, 1 to 2 °C', value: '2' },
    ]);
  });

  it('gives a box of ready quartiles the unit of its field', () => {
    const boxes = normalizeCombinedData({
      xAxe: 'm',
      layers: [{ type: 'box', field: 'v', label: 'Daily' }],
      axisDetails: { v: { measure_unit: 'GW' } },
      data: [{ m: 'Jan', q1: 2, median: 3, q3: 4, min: 1, max: 6 }],
    });
    const [series] = boxes.series;
    expect(combinedTooltip(boxes, { kind: 'position', x: 'Jan', values: [{ series, box: series.boxes[0] }] }).rows).toEqual([
      { label: 'Daily, median', value: '3 GW' },
      { label: 'Middle half', value: '2 to 4 GW' },
      { label: 'Whiskers', value: '1 to 6 GW' },
    ]);
  });

  it('scales a percentage given as a share', () => {
    const share = normalizeCombinedData({
      xAxe: 'm',
      layers: [{ type: 'line', field: 'rate' }],
      axisDetails: { rate: { measure_unit_type: 'percentage', measure_unit_symbol: '%' } },
      data: [{ m: 'Jan', rate: 0.256 }],
    });
    const [series] = share.series;
    expect(combinedTooltip(share, { kind: 'position', x: 'Jan', values: [{ series, point: series.points[0] }] }).rows[0].value).toBe('25.60 %');
  });
});
