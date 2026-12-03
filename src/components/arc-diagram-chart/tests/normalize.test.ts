import { describe, expect, it } from 'vitest';

import { arcDiagramDefault } from '../../../stories/fixtures/arc-diagram.js';
import { normalizeArcDiagramData } from '../lib/index.js';

describe('normalizeArcDiagramData', () => {
  it('reads a FuseDash payload: source, target, the two groups and the weight', () => {
    const model = normalizeArcDiagramData(arcDiagramDefault);
    expect(model.nodes).toHaveLength(55);
    expect(model.groups).toEqual(['UI', 'State', 'API', 'Services', 'Data', 'Infra']);
    expect(model.nodeLabel).toBe('Modules');
    expect(model.valueLabel).toBe('Imports');
    expect(model.groupLabel).toBe('Layer');
    expect(model.weighted).toBe(true);
    // the design's headline: 145 imports point back up the stack
    expect(model.links.filter((l) => l.upward).reduce((sum, l) => sum + l.weight, 0)).toBe(145);
  });

  it('orders the line by group, then by first appearance inside the group', () => {
    const model = normalizeArcDiagramData({
      data: [
        { s: 'b1', t: 'a1', sg: 'B', tg: 'A' },
        { s: 'a2', t: 'b2', sg: 'A', tg: 'B' },
        { s: 'a1', t: 'a2', sg: 'A', tg: 'A' },
      ],
      xAxe: ['s', 't', 'sg', 'tg'],
    });
    expect(model.groups).toEqual(['B', 'A']);
    expect(model.nodes.map((n) => n.name)).toEqual(['b1', 'b2', 'a1', 'a2']);
    expect(model.nodes.map((n) => n.index)).toEqual([0, 1, 2, 3]);
  });

  it('marks a link whose target group comes before its source group as pointing up, and measures its span', () => {
    const model = normalizeArcDiagramData([
      { source: 'ui', target: 'db', sourceGroup: 'top', targetGroup: 'bottom' },
      { source: 'db', target: 'ui', sourceGroup: 'bottom', targetGroup: 'top' },
    ]);
    expect(model.links.map((l) => [l.upward, l.span])).toEqual([
      [false, 1],
      [true, 1],
    ]);
  });

  it('gives a target-only node the source group when no target group is named', () => {
    const model = normalizeArcDiagramData({ data: [{ s: 'a', t: 'b', g: 'G' }], xAxe: ['s', 't', 'g'] });
    expect(model.nodes.map((n) => n.group)).toEqual(['G', 'G']);
  });

  it('sums repeated pairs, totals each node in and out, and counts each row once without a weight', () => {
    const model = normalizeArcDiagramData({
      data: [
        { s: 'a', t: 'b' },
        { s: 'a', t: 'b' },
        { s: 'b', t: 'c' },
      ],
      xAxe: ['s', 't'],
    });
    expect(model.weighted).toBe(false);
    expect(model.links.map((l) => l.weight)).toEqual([2, 1]);
    expect(model.nodes.map((n) => [n.name, n.out, n.in, n.degree])).toEqual([
      ['a', 2, 0, 2],
      ['b', 1, 2, 3],
      ['c', 0, 1, 1],
    ]);
    expect(model.total).toBe(3);
    expect(model.maxDegree).toBe(3);
  });

  it('drops links to themselves and rows without a name or with a weight of zero or less', () => {
    const model = normalizeArcDiagramData([
      { source: 'a', target: 'a', value: 3 },
      { source: 'a', target: '', value: 3 },
      { source: 'a', target: 'b', value: 0 },
      { source: 'a', target: 'c', value: -1 },
      { source: 'a', target: 'd', value: 2 },
    ]);
    expect(model.nodes.map((n) => n.name)).toEqual(['a', 'd']);
    expect(model.links).toHaveLength(1);
  });

  it('is empty for nothing it can draw', () => {
    expect(normalizeArcDiagramData(null).links).toEqual([]);
    expect(normalizeArcDiagramData({ data: [] }).links).toEqual([]);
    expect(normalizeArcDiagramData({ data: [{ s: 'a', t: 'b' }], xAxe: ['s'] }).links).toEqual([]);
  });
});
