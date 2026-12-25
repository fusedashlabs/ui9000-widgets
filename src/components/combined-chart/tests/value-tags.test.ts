import { describe, expect, it } from 'vitest';

import { placeValueTags, type TagMark } from '../render/value-tags.js';

const frame = { x: 0, y: 0, width: 300, height: 200 };
const mark = (key: string, x: number, y: number, extra: Partial<TagMark> = {}): TagMark => ({ key, x, y, text: '12.5', ...extra });
const keys = (marks: TagMark[]) => placeValueTags(marks, frame).map((t) => t.key);

describe('placeValueTags', () => {
  it('drops the tag that would cover one already placed', () => {
    expect(keys([mark('a', 100, 100), mark('b', 110, 102), mark('c', 200, 100)])).toEqual(['a', 'c']);
  });

  it('never covers another mark’s point, but sits by its own', () => {
    const covers = (x: number, y: number) => ({ x: x - 5, y: y - 5, width: 10, height: 10 });
    expect(keys([mark('line', 100, 90, { covers: covers(100, 94) }), mark('bar', 100, 105)])).toEqual(['line']);
  });

  it('keeps tags inside the frame', () => {
    const [left, right] = placeValueTags([mark('l', 1, 100), mark('r', 299, 100)], frame);
    expect(left.x).toBe(0);
    expect(right.x + right.width).toBe(300);
    expect(keys([mark('top', 100, 5), mark('bottom', 100, 195, { below: true })])).toEqual([]);
  });

  it('goes to the other side when there is no room aside', () => {
    const [a, b] = placeValueTags([mark('a', 100, 100, { aside: 8 }), mark('b', 290, 100, { aside: 8 })], frame);
    expect(a.x).toBe(108);
    expect(b.x + b.width).toBe(282);
  });
});
