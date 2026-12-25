import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import { FD } from '../../../utils/fusedash-visual.js';
import fusedashFixture from '../../../stories/fixtures/parallel-coordinates.fusedash.json';
import {
  normalizeParallelCoordinatesData,
  type ParallelCoordinatesFusePayload,
  type ParallelCoordinatesOrientation,
} from '../lib/index.js';
import { renderParallelCoordinatesChart } from '../render/draw.js';

const FUSEDASH_MOCK = fusedashFixture as unknown as ParallelCoordinatesFusePayload;

function draw(
  overrides: Partial<{
    payload: ParallelCoordinatesFusePayload;
    orientation: ParallelCoordinatesOrientation;
    width: number;
    height: number;
    showLegend: boolean;
    showDistribution: boolean;
    colorKey: string;
    onColorKeyChange: (key: string) => void;
  }> = {},
): HTMLElement {
  const {
    payload = FUSEDASH_MOCK,
    orientation = 'horizontal',
    width = 760,
    height = 420,
    showLegend = true,
    showDistribution,
    colorKey,
    onColorKeyChange,
  } = overrides;
  const container = document.createElement('div');
  renderParallelCoordinatesChart(container, {
    model: { ...normalizeParallelCoordinatesData(payload), orientation },
    width,
    height,
    margin:
      orientation === 'vertical'
        ? { ...FD.parallelVerticalMargin }
        : { ...FD.parallelMargin },
    theme: DEFAULT_THEME,
    orientation,
    showLegend,
    showDistribution,
    colorKey,
    onColorKeyChange,
  });
  return container;
}

describe('renderParallelCoordinatesChart', () => {
  it('draws one axis per dimension and one polyline per row', () => {
    const svg = draw().querySelector('svg') as SVGSVGElement;

    expect(svg.querySelectorAll('.x-axis')).toHaveLength(4);
    expect(svg.querySelectorAll('.line-path')).toHaveLength(15);
    expect(svg.querySelectorAll('.axis-title')).toHaveLength(4);
  });

  it('gives every horizontal axis its full band when they fit', () => {
    const svg = draw({ height: 420 }).querySelector('svg') as SVGSVGElement;
    const { top, bottom } = FD.parallelMargin;

    expect(svg.getAttribute('height')).toBe(
      String(FD.parallelAxisSpacing * 4 + top + bottom * 2),
    );
  });

  it('moves horizontal axes closer to fit the frame, and outgrows it only once they are at their closest', () => {
    const axes = ['a', 'b', 'c', 'd', 'e', 'f'];
    const payload = {
      xAxe: ['id'],
      yAxe: ['dimensions'],
      uniqueValues: { dimensions: axes },
      data: [1, 2, 3].map((n) => ({ id: `row ${n}`, ...Object.fromEntries(axes.map((axis) => [axis, n])) })),
    } as unknown as ParallelCoordinatesFusePayload;
    const read = (height: number) => {
      const svg = draw({ payload, height }).querySelector('svg') as SVGSVGElement;
      const ys = [...svg.querySelectorAll('.x-axis')].map((g) => Number(/, (.*?)\)/.exec(g.getAttribute('transform') ?? '')?.[1]));
      return { svg: Number(svg.getAttribute('height')), gap: ys[1] - ys[0] };
    };
    const [roomy, snug, short] = [read(520), read(354), read(200)];
    expect(roomy.svg).toBeLessThan(520);
    expect(snug.svg).toBe(354);
    expect(snug.gap).toBeLessThan(roomy.gap);
    expect(snug.gap).toBeGreaterThan(FD.parallelAxisMinStep);
    expect(short.gap).toBeCloseTo(FD.parallelAxisMinStep, 6);
    expect(short.svg).toBeGreaterThan(200);
  });

  it('puts the maximum at the top of a vertical axis', () => {
    const svg = draw({ orientation: 'vertical' }).querySelector('svg') as SVGSVGElement;
    // sepalLength spans 4.6–7.1; the rows holding each end must straddle the
    // plot the right way up, and agree with the min-at-bottom colour ramp.
    const ys = [...svg.querySelectorAll('.line-path')].map((p) =>
      Number((p.getAttribute('d') as string).slice(1).split(',')[1].split('L')[0]),
    );
    const rows = normalizeParallelCoordinatesData(FUSEDASH_MOCK).rows;
    const values = rows.map((r) => r.values.sepalLength as number);
    const highest = ys[values.indexOf(Math.max(...values))];
    const lowest = ys[values.indexOf(Math.min(...values))];

    expect(highest).toBeLessThan(lowest);
  });

  it('orders vertical tick labels high to low down the axis', () => {
    const svg = draw({ orientation: 'vertical' }).querySelector('svg') as SVGSVGElement;
    const firstAxis = svg.querySelector('.y-axis') as SVGGElement;
    const ticks = [...firstAxis.querySelectorAll('.tick')].map((t) => ({
      y: Number(/translate\(.*?,(.*?)\)/.exec(t.getAttribute('transform') ?? '')?.[1]),
      value: Number(t.querySelector('text')?.textContent),
    }));

    expect(ticks.length).toBeGreaterThan(1);
    for (let i = 1; i < ticks.length; i++) {
      expect(ticks[i].value).toBeGreaterThan(ticks[i - 1].value);
      expect(ticks[i].y).toBeLessThan(ticks[i - 1].y);
    }
  });

  it('fits the vertical plot to the frame and swaps the axis class', () => {
    const container = draw({ orientation: 'vertical', height: 380 });
    const svg = container.querySelector('svg') as SVGSVGElement;

    expect(svg.getAttribute('height')).toBe('380');
    expect(svg.querySelectorAll('.y-axis')).toHaveLength(4);
    expect(svg.querySelectorAll('.x-axis')).toHaveLength(0);
  });

  it('colours lines by the active axis and emphasises its title', () => {
    const svg = draw({ colorKey: 'petalWidth' }).querySelector('svg') as SVGSVGElement;
    const titles = [...svg.querySelectorAll('.axis-title')];
    const active = titles.find((t) => t.textContent === 'petalWidth');

    expect(active?.getAttribute('font-weight')).toBe('600');
    expect(active?.getAttribute('font-size')).toBe(String(FD.parallelTitleSizeActive));
    // Ramp ends land on the rows holding the min and max petalWidth.
    const strokes = [...svg.querySelectorAll('.line-path')].map((p) =>
      p.getAttribute('stroke'),
    );
    expect(new Set(strokes).size).toBeGreaterThan(1);
  });

  it('moves the colour ramp when an axis is clicked', () => {
    const changed: string[] = [];
    const svg = draw({ onColorKeyChange: (key) => changed.push(key) }).querySelector(
      'svg',
    ) as SVGSVGElement;
    const before = svg.querySelector('.line-path')?.getAttribute('stroke');

    const petalLength = [...svg.querySelectorAll('.x-axis')].find((g) =>
      g.querySelector('.axis-title')?.textContent?.startsWith('petalLength'),
    );
    petalLength?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(changed).toEqual(['petalLength']);
    expect(svg.querySelector('.line-path')?.getAttribute('stroke')).not.toBe(before);
    // Recoloured in place — the plot is never rebuilt.
    expect(svg.querySelectorAll('.line-path')).toHaveLength(15);
  });

  it('reclaims the right gutter when the legend is hidden', () => {
    const withLegend = draw().querySelector('.color-legend rect');
    const without = draw({ showLegend: false });

    expect(withLegend).not.toBeNull();
    expect(without.querySelector('.color-legend')).toBeNull();
    const axisWidth = (container: Element | null) =>
      container?.querySelector('.x-axis .domain')?.getAttribute('d') ?? '';
    expect(axisWidth(without.querySelector('svg'))).not.toBe(
      axisWidth(draw().querySelector('svg')),
    );
  });

  it('renders nothing for an empty model or an unusably small frame', () => {
    const empty = document.createElement('div');
    renderParallelCoordinatesChart(empty, {
      model: normalizeParallelCoordinatesData(null),
      width: 600,
      height: 400,
      margin: { ...FD.parallelMargin },
      theme: DEFAULT_THEME,
      orientation: 'horizontal',
      showLegend: true,
    });
    expect(empty.querySelector('svg')).toBeNull();
    expect(draw({ width: 40 }).querySelector('svg')).toBeNull();
    expect(draw({ height: 20 }).querySelector('svg')).toBeNull();
  });

  it('puts titles on two rows when the last two do not fit, inside the same frame', () => {
    const read = (width: number) => {
      const svg = draw({ orientation: 'vertical', width }).querySelector('svg') as SVGSVGElement;
      const top = Number(/,(.*?)\)/.exec(svg.querySelector(':scope > g')?.getAttribute('transform') ?? '')?.[1]);
      const ys = [...svg.querySelectorAll('.line-path')].flatMap((p) =>
        [...(p.getAttribute('d') ?? '').matchAll(/,([\d.]+)/g)].map((m) => Number(m[1])),
      );
      return {
        rows: [...svg.querySelectorAll('.axis-title')].map((t) => top + Number(t.getAttribute('y'))),
        bottom: Math.round(top + Math.max(...ys)),
      };
    };
    const wide = read(760);
    const narrow = read(300);
    expect(wide.rows).toEqual([10, 10, 10, 10]);
    expect(narrow.rows).toEqual([10, 24, 10, 24]);
    expect(narrow.bottom).toBe(wide.bottom);
  });

  it('draws no distribution unless asked', () => {
    expect(draw().querySelectorAll('.distribution')).toHaveLength(0);
  });

  it.each(['horizontal', 'vertical'] as const)('counts the rows along each %s axis, behind the ticks', (orientation) => {
    const svg = draw({ orientation, showDistribution: true }).querySelector('svg') as SVGSVGElement;
    expect(svg.querySelectorAll('.distribution-axis')).toHaveLength(4);
    const bins = [...svg.querySelectorAll('.distribution-bin')];
    expect(bins.length).toBeGreaterThan(4);
    for (const bin of bins) {
      expect(Number(bin.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(bin.getAttribute('height'))).toBeGreaterThan(0);
    }
    // painted first, so the tick labels stay readable
    expect(svg.querySelector('.plot')?.parentElement?.firstElementChild?.getAttribute('class')).toBe('distribution');
  });

  it.each([
    ['horizontal', 'height'],
    ['vertical', 'width'],
  ] as const)('gives every %s axis its own length scale', (orientation, side) => {
    // half the rows in one bin on the first axis, a few in each on the second
    const payload = {
      xAxe: ['id'],
      yAxe: ['dimensions'],
      uniqueValues: { dimensions: ['flag', 'spread'] },
      data: Array.from({ length: 24 }, (_, i) => ({ id: `row ${i}`, flag: i % 2, spread: i })),
    } as unknown as ParallelCoordinatesFusePayload;
    const axes = [...draw({ payload, orientation, showDistribution: true }).querySelectorAll('.distribution-axis')];
    expect(axes.map((axis) => axis.childElementCount)).toEqual([2, 8]);
    const [flag, spread] = axes.map((axis) => Math.max(...[...axis.children].map((bin) => Number(bin.getAttribute(side)))));
    expect(flag).toBeGreaterThan(20);
    expect(spread).toBeCloseTo(flag, 6);
  });

  it('still shows a bin with one row next to a very full one', () => {
    const payload = {
      xAxe: ['id'],
      yAxe: ['dimensions'],
      uniqueValues: { dimensions: ['skewed', 'other'] },
      data: Array.from({ length: 400 }, (_, i) => ({ id: `row ${i}`, skewed: i === 399 ? 1000 : 1, other: i })),
    } as unknown as ParallelCoordinatesFusePayload;
    const [axis] = draw({ payload, orientation: 'vertical', showDistribution: true }).querySelectorAll('.distribution-axis');
    const lengths = [...axis.children].map((bin) => Number(bin.getAttribute('width')));
    expect(lengths).toHaveLength(2);
    expect(Math.min(...lengths)).toBe(1);
  });

  it.each([
    ['horizontal', 'y', 'height', 'data-m-ay'],
    ['vertical', 'x', 'width', 'data-m-ax'],
  ] as const)('grows each distribution out of its %s axis', (orientation, start, size, pin) => {
    for (const axis of draw({ orientation, showDistribution: true }).querySelectorAll('.distribution-axis')) {
      const bins = [...axis.children].map((bin) => [Number(bin.getAttribute(start)), Number(bin.getAttribute(size))]);
      const at = Number(axis.getAttribute(pin) ?? NaN);
      // the last vertical axis hangs its bars to the left, so they end on it
      expect(bins.every(([x]) => x === at) || bins.every(([x, length]) => Math.abs(x + length - at) < 1e-6)).toBe(true);
    }
  });
});
