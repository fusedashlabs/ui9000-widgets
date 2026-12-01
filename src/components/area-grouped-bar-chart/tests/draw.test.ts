import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import fixture from '../../../stories/fixtures/area-grouped-bar.fusedash.json';
import { FD } from '../../../utils/fusedash-visual.js';
import { normalizeAreaGroupedBarData } from '../lib/normalize.js';
import { renderAreaGroupedBarChart } from '../render/draw.js';

function draw(width: number): HTMLElement {
  const container = document.createElement('div');
  renderAreaGroupedBarChart(container, {
    model: normalizeAreaGroupedBarData(fixture as never),
    width,
    height: 360,
    theme: DEFAULT_THEME,
  });
  return container;
}

describe('renderAreaGroupedBarChart', () => {
  it.each([640, 1100])('leaves the same gap between every pair of bars in a group at %ipx', (width) => {
    const container = draw(width);
    const groups = [...container.querySelectorAll('.bar-category')];
    expect(groups.length).toBeGreaterThan(0);
    for (const group of groups) {
      const bars = [...group.querySelectorAll('.bar')].map((bar) => ({
        x: Number(bar.getAttribute('x')),
        width: Number(bar.getAttribute('width')),
      }));
      expect(bars).toHaveLength(5);
      for (let i = 1; i < bars.length; i += 1) {
        const gap = bars[i]!.x - (bars[i - 1]!.x + bars[i - 1]!.width);
        expect(gap).toBeCloseTo(FD.barGroupGap, 5);
      }
      expect(new Set(bars.map((b) => b.width.toFixed(4))).size).toBe(1);
    }
  });

  it.each([640, 1100])('leaves a gutter between the last bar of a category and the first of the next at %ipx', (width) => {
    const container = draw(width);
    const shift = (el: Element) => Number(/translate\(([\d.]+)/.exec(el.getAttribute('transform') ?? '')?.[1]);
    const groups = [...container.querySelectorAll('.bar-category')];
    for (let i = 1; i < groups.length; i += 1) {
      const lastOfPrevious = [...groups[i - 1]!.querySelectorAll('.bar')].at(-1)!;
      const firstOfNext = groups[i]!.querySelector('.bar')!;
      const end = shift(groups[i - 1]!) + Number(lastOfPrevious.getAttribute('x')) + Number(lastOfPrevious.getAttribute('width'));
      const start = shift(groups[i]!) + Number(firstOfNext.getAttribute('x'));
      // Wider than the gap inside a group, so a group reads as one.
      expect(start - end).toBeGreaterThan(FD.barGroupGap);
    }
  });
});
