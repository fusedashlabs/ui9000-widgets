import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/chord-network.default.json';
import { normalizeChordNetworkData, type ChordNetworkFusePayload } from '../lib/index.js';

describe('normalizeChordNetworkData', () => {
  it('reads a FuseDash payload: source, category, target, value and the two measures', () => {
    const model = normalizeChordNetworkData(fixture as unknown as ChordNetworkFusePayload);
    expect(model.links).toHaveLength(119);
    expect(model.sources).toHaveLength(48);
    expect(model.targets).toHaveLength(37);
    expect(model.categories).toEqual(['Europe', 'North America', 'Asia', 'Africa', 'South America', 'Oceania']);
    expect(model.hasSourceMeasure).toBe(true);
    expect(model.hasTargetMeasure).toBe(true);
    expect(model.sourceLabel).toBe('Locations');
    expect(model.targetLabel).toBe('Languages');
    expect(model.valueLabel).toBe('Page views');
    expect(model.categoryLabel).toBe('Region');
    expect(model.sourceMeasureLabel).toBe('Views / person');
  });

  it('totals each node, and keeps its first category and its largest measure', () => {
    const model = normalizeChordNetworkData({
      data: [
        { a: 'p', c: 'north', b: 'x', n: 2, m: 5 },
        { a: 'p', c: 'south', b: 'y', n: 3, m: 9 },
      ],
      xAxe: ['a', 'c'],
      groupBy: ['b'],
      yAxe: ['n', 'm'],
    });
    expect(model.sources).toEqual([{ name: 'p', category: 'north', total: 5, measure: 9, hasMeasure: true }]);
    expect(model.hasTargetMeasure).toBe(false);
  });

  it('drops rows it cannot draw and folds repeated pairs', () => {
    const model = normalizeChordNetworkData([
      { source: 'a', target: 'x', value: 2 },
      { source: 'a', target: 'x', value: 3 },
      { source: 'a', target: 'y', value: 0 },
      { source: '', target: 'y', value: 1 },
    ]);
    expect(model.links).toEqual([{ source: 'a', target: 'x', value: 5 }]);
    expect(model.targets.map((n) => n.name)).toEqual(['x']);
    expect(model.categories).toEqual([]);
  });

  it('counts each row once without a value field', () => {
    const model = normalizeChordNetworkData({ data: [{ a: 'p', b: 'q' }, { a: 'p', b: 'q' }], xAxe: ['a'], groupBy: ['b'] });
    expect(model.links).toEqual([{ source: 'p', target: 'q', value: 2 }]);
  });

  it('is empty for nothing it can draw', () => {
    expect(normalizeChordNetworkData(null).links).toEqual([]);
    expect(normalizeChordNetworkData({ data: [] }).links).toEqual([]);
  });
});
