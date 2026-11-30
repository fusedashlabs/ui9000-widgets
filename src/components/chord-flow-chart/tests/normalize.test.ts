import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/chord-flow.default.json';
import { MAX_CHORD_LINKS, normalizeChordFlowData, type ChordFlowFusePayload } from '../lib/index.js';

describe('normalizeChordFlowData', () => {
  it('reads a FuseDash payload: source, target, value, and their labels', () => {
    const model = normalizeChordFlowData(fixture as unknown as ChordFlowFusePayload);
    expect(model.links).toHaveLength(9);
    expect(model.sources).toHaveLength(7);
    expect(model.targets).toEqual(['Closed with signed evidence', 'Waiting on a person']);
    expect(model.sourceLabel).toBe('Events in, by source');
    expect(model.targetLabel).toBe('What the step did');
    expect(model.valueLabel).toBe('Events');
  });

  it('keeps the order the data first names its sources and targets', () => {
    const model = normalizeChordFlowData([
      { source: 'b', target: 'y', value: 1 },
      { source: 'a', target: 'x', value: 5 },
    ]);
    expect(model.sources).toEqual(['b', 'a']);
    expect(model.targets).toEqual(['y', 'x']);
  });

  it('folds repeated pairs and drops zero, negative and blank rows', () => {
    const model = normalizeChordFlowData([
      { source: 'a', target: 'x', value: 2 },
      { source: 'a', target: 'x', value: 3 },
      { source: 'a', target: 'y', value: 0 },
      { source: 'b', target: 'y', value: -4 },
      { source: '', target: 'y', value: 1 },
      { source: 'b', target: 'x', value: Number.NaN },
    ]);
    expect(model.links).toEqual([{ source: 'a', target: 'x', value: 5 }]);
    expect(model.targets).toEqual(['x']);
  });

  it('counts each row once when the payload names no measure', () => {
    const model = normalizeChordFlowData({
      data: [
        { from: 'a', to: 'x' },
        { from: 'a', to: 'x' },
      ],
      xAxe: ['from'],
      groupBy: ['to'],
    });
    expect(model.links).toEqual([{ source: 'a', target: 'x', value: 2 }]);
  });

  it('takes the fields from arrangeBy and display when the editor built it', () => {
    const model = normalizeChordFlowData({
      data: [{ a: 'p', b: 'q', n: 7 }],
      arrangeBy: ['a', 'b'],
      display: ['n'],
    });
    expect(model.links).toEqual([{ source: 'p', target: 'q', value: 7 }]);
  });

  it('keeps the largest links past the cap', () => {
    const links = Array.from({ length: MAX_CHORD_LINKS + 50 }, (_, i) => ({
      source: `s${i}`,
      target: 't',
      value: i + 1,
    }));
    const model = normalizeChordFlowData(links);
    expect(model.links).toHaveLength(MAX_CHORD_LINKS);
    expect(model.sources).not.toContain('s0');
  });

  it('is empty for nothing it can draw', () => {
    expect(normalizeChordFlowData(null).links).toEqual([]);
    expect(normalizeChordFlowData([]).links).toEqual([]);
    expect(normalizeChordFlowData({ data: [] }).links).toEqual([]);
  });
});
