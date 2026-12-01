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

  it('keeps the bars of a group inside their category', () => {
    const container = draw(640);
    const first = container.querySelector('.bar-category')!;
    const bars = [...first.querySelectorAll('.bar')];
    const last = bars.at(-1)!;
    const next = container.querySelectorAll('.bar-category')[1]!;
    const shift = (el: Element) => Number(/translate\(([\d.]+)/.exec(el.getAttribute('transform') ?? '')?.[1]);
    expect(Number(last.getAttribute('x')) + Number(last.getAttribute('width'))).toBeLessThanOrEqual(shift(next) - shift(first) + 1e-6);
  });
});
