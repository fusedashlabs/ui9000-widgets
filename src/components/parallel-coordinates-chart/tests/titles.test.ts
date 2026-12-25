import { describe, expect, it } from 'vitest';

import { truncateString } from '../../../utils/truncate.js';
import { layoutAxisTitles } from '../lib/index.js';

/** Six px a character, 6.36 in the semibold the layout allows for. */
const measure = (text: string): number => text.length * 6;

describe('layoutAxisTitles', () => {
  it('keeps one row while the last two titles fit between their axes', () => {
    expect(layoutAxisTitles(['temperature', 'wind', 'price'], 80, 0, measure)).toEqual({ rows: 1, lengths: [11, 4, 5] });
  });

  it('takes two rows when they do not, instead of cutting them', () => {
    const iris = ['sepalLength', 'sepalWidth', 'petalLength', 'petalWidth'];
    expect(layoutAxisTitles(iris, 84, 0, measure)).toEqual({ rows: 2, lengths: [11, 10, 11, 10] });
  });

  it('gives what a short title leaves to the one it shares a gap with', () => {
    const { lengths } = layoutAxisTitles(['Customer lifetime', 'Orders in a year', 'Price'], 70, 0, measure);
    // 132 px for the first and the last, of which "Price" takes 32
    expect([lengths[0], lengths[2]]).toEqual([12, 5]);
  });

  it('leaves a single title alone', () => {
    expect(layoutAxisTitles(['temperature'], 300, 0, measure)).toEqual({ rows: 1, lengths: [11] });
  });

  it.each([2, 3, 4, 5, 6, 9])('never runs %d titles into each other or out of the chart', (count) => {
    const names = ['Average order value', 'Orders', 'x', 'Customer lifetime value in euros', 'Price', 'Returned items share'];
    const roomRight = 20;
    for (let step = 40; step <= 300; step += 7) {
      for (let shift = 0; shift < names.length; shift += 1) {
        const titles = Array.from({ length: count }, (_, i) => names[(i + shift) % names.length]);
        const { rows, lengths } = layoutAxisTitles(titles, step, roomRight, measure);
        const last = count - 1;
        const spans = titles.map((title, i) => {
          const width = measure(truncateString(title, lengths[i])) * 1.06;
          const start = i === last ? last * step - width : i * step;
          return { row: rows === 2 ? (last - i) % 2 : 0, start, end: start + width };
        });
        const clashes = spans.flatMap((a, i) => spans.slice(i + 1).filter((b) => a.row === b.row && b.start - a.end < 7.99));
        const outside = spans.filter((s) => s.start < -0.01 || s.end > last * step + roomRight + 0.01);
        expect({ step, titles, clashes, outside }).toEqual({ step, titles, clashes: [], outside: [] });
      }
    }
  });
});
