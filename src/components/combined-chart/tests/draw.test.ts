// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { areaAndBars, boxesAndLine, bubblesAndLines, linesAndBars, scatterAndHistogram, scatterAndLines } from '../../../stories/fixtures/combined.js';
import { DEFAULT_THEME } from '../../../types/index.js';
import { normalizeCombinedData, type CombinedHover, type CombinedLayerType, type CombinedPayload } from '../lib/index.js';
import { renderCombinedChart, type RenderCombinedChartOptions } from '../render/draw.js';

function draw(payload: CombinedPayload, options: Partial<RenderCombinedChartOptions> = {}): HTMLElement {
  const root = document.createElement('div');
  renderCombinedChart(root, { model: normalizeCombinedData(payload), width: 700, height: 340, theme: DEFAULT_THEME, ...options });
  return root;
}
const hide = (...types: CombinedLayerType[]) => new Set(types);
const count = (root: Element, selector: string) => root.querySelectorAll(selector).length;
const labels = (root: Element, axis: string) => [...root.querySelectorAll(`${axis} .tick text`)].map((t) => t.textContent);

describe('renderCombinedChart', () => {
  it('overlaps lines and bars', () => {
    const root = draw(linesAndBars, { hidden: hide('area', 'box') });
    expect([count(root, '.line'), count(root, '.bar'), count(root, '.area'), count(root, '.box')]).toEqual([2, 12, 0, 0]);
  });

  it('puts an area behind grouped bars and its line over them', () => {
    const root = draw(areaAndBars, { hidden: hide('line', 'box') });
    expect(count(root, '.bar')).toBe(24);
    const order = [...root.querySelectorAll('.area, .bar, .line')].map((el) => el.getAttribute('class'));
    expect(order[0]).toBe('area');
    expect(order[order.length - 1]).toBe('line');
  });

  it('overlaps boxes and a line', () => {
    const root = draw(boxesAndLine, { hidden: hide('bar', 'area') });
    expect([count(root, '.box'), count(root, '.line')]).toEqual([12, 1]);
  });

  it('draws a second axis for the histogram, and only then', () => {
    const both = draw(scatterAndHistogram, { hidden: hide('line', 'area', 'bubble') });
    expect(count(both, '.y-axis-right .tick')).toBeGreaterThan(1);
    expect(count(both, '.dot')).toBe(122);
    const alone = draw(scatterAndHistogram, { hidden: hide('line', 'area', 'scatter', 'bubble') });
    expect(count(alone, '.y-axis-right')).toBe(0);
    expect(count(alone, '.y-axis .tick')).toBeGreaterThan(1);
  });

  it('keeps the horizontal axis where it is when a layer is turned off', () => {
    const all = draw(scatterAndLines, { hidden: hide('histogram') });
    const some = draw(scatterAndLines, { hidden: hide('histogram', 'area', 'line', 'bubble') });
    expect(labels(some, '.x-axis')).toEqual(labels(all, '.x-axis'));
  });

  it('draws bubbles behind the lines, the largest at the back', () => {
    const root = draw(bubblesAndLines, { hidden: hide('histogram', 'area', 'scatter') });
    const radii = [...root.querySelectorAll('.bubble')].map((b) => Number(b.getAttribute('r')));
    expect(radii).toHaveLength(61);
    expect(radii).toEqual([...radii].sort((a, b) => b - a));
    const layers = [...root.querySelectorAll('.layer')].map((g) => g.getAttribute('class'));
    expect(layers.indexOf('layer layer-bubble')).toBeLessThan(layers.indexOf('layer layer-line'));
  });

  it('draws a negative size as an empty circle', () => {
    const root = draw({ xAxe: 'x', layers: [{ type: 'bubble', field: 'y', size: 'n' }], data: [{ x: 1, y: 1, n: 8 }, { x: 2, y: 2, n: -8 }] });
    const [plus, minus] = root.querySelectorAll('.bubble');
    expect(plus.getAttribute('fill')).toMatch(/^url/);
    expect(minus.getAttribute('fill')).toBe('none');
    expect(minus.getAttribute('r')).toBe(plus.getAttribute('r'));
  });

  it('reads the small bubble that lies on a large one, and the large one beside it', () => {
    const seen: CombinedHover[] = [];
    const data = [{ x: 0, y: 0, n: 1 }, { x: 50, y: 50, n: 100 }, { x: 50.5, y: 50, n: 4 }, { x: 100, y: 100, n: 1 }];
    const root = draw({ xAxe: 'x', layers: [{ type: 'bubble', field: 'y', size: 'n' }], data }, { onHover: (hover) => seen.push(hover) });
    document.body.append(root);
    const [large, small] = root.querySelectorAll('.bubble');
    const at = (el: Element, dx = 0) =>
      root.querySelector('.hit-area')?.dispatchEvent(
        new MouseEvent('mousemove', { clientX: Number(el.getAttribute('cx')) + dx, clientY: Number(el.getAttribute('cy')), bubbles: true }),
      );
    at(small);
    at(large, 3 - Number(large.getAttribute('r')));
    expect(seen.map((hover) => hover.kind === 'dot' && hover.point.size)).toEqual([4, 100]);
    root.remove();
  });

  it('draws nothing without a shown layer or without room', () => {
    expect(draw(linesAndBars, { hidden: hide('line', 'area', 'bar', 'box') }).childElementCount).toBe(0);
    expect(draw(linesAndBars, { width: 60 }).childElementCount).toBe(0);
  });

  it('writes values that do not overlap', () => {
    const root = draw(areaAndBars, { hidden: hide('box'), showValues: true });
    const boxes = [...root.querySelectorAll('.value-tag rect')].map((r) => ['x', 'y', 'width', 'height'].map((a) => Number(r.getAttribute(a))));
    expect(boxes.length).toBeGreaterThan(12);
    boxes.forEach(([ax, ay, aw, ah], i) =>
      boxes.slice(i + 1).forEach(([bx, by, bw, bh]) => {
        expect(ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah).toBe(false);
      }),
    );
  });

  it('hangs negative bars from zero and rounds their free end', () => {
    const root = draw({ xAxe: 'm', layers: [{ type: 'bar', field: 'v' }], data: [{ m: 'a', v: 10 }, { m: 'b', v: -10 }, { m: 'c', v: 0 }] });
    const paths = [...root.querySelectorAll('.bar')].map((b) => b.getAttribute('d') ?? '');
    expect(paths).toHaveLength(3);
    expect(paths.join('')).not.toMatch(/NaN|undefined/);
    expect(root.querySelectorAll('.bar')[1].getAttribute('data-m-o')).toBe('top');
  });

  it('never writes NaN, whatever the layers', () => {
    for (const payload of [linesAndBars, areaAndBars, boxesAndLine, scatterAndLines, bubblesAndLines, scatterAndHistogram]) {
      expect(draw(payload, { showValues: true }).innerHTML).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('reads every shown layer at the nearest category', () => {
    const seen: CombinedHover[] = [];
    const root = draw(linesAndBars, { hidden: hide('box'), onHover: (hover) => seen.push(hover) });
    document.body.append(root);
    root.querySelector('.hit-area')?.dispatchEvent(new MouseEvent('mousemove', { clientX: 60, clientY: 100, bubbles: true }));
    const [hover] = seen;
    expect(hover.kind === 'position' && [hover.x, hover.values.map((v) => v.series.type)]).toEqual(['Jan', ['line', 'line', 'bar', 'area']]);
    root.remove();
  });
});
