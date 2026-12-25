import { describe, expect, it } from 'vitest';

import { binValues, defaultBinCount } from './bins.js';

describe('binValues', () => {
  it('counts every value once, the highest in the last bin', () => {
    const bins = binValues([0, 1, 2, 3, 4, 5, 10], [0, 10], 5);
    expect(bins.map((b) => b.count)).toEqual([2, 2, 2, 0, 1]);
    expect(bins[0]).toMatchObject({ x0: 0, x1: 2 });
    expect(bins[4].x1).toBe(10);
  });

  it('puts one repeated value in a bin instead of dividing by zero', () => {
    const bins = binValues([7, 7, 7], [7, 7], 6);
    expect(bins.reduce((n, b) => n + b.count, 0)).toBe(3);
    expect(bins.every((b) => Number.isFinite(b.x0) && b.x1 > b.x0)).toBe(true);
  });

  it('leaves out values outside the range and unusable ranges', () => {
    expect(binValues([-1, 5, 99, NaN], [0, 10], 2).map((b) => b.count)).toEqual([0, 1]);
    expect(binValues([1], [5, 1], 3)).toEqual([]);
  });

  it('picks more bins for more values, within limits', () => {
    expect(defaultBinCount(0)).toBe(6);
    expect(defaultBinCount(400)).toBe(20);
    expect(defaultBinCount(1e6)).toBe(40);
  });
});
