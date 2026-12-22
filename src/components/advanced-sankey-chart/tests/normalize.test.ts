import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/advanced-sankey.figma.json';
import {
  applyColumnFilters,
  normalizeAdvancedSankeyData,
  type AdvancedSankeyFusePayload,
  type AdvancedSankeyGraphPayload,
} from '../lib/index.js';

const GRAPH = fixture as unknown as AdvancedSankeyGraphPayload;

describe('normalizeAdvancedSankeyData', () => {
  it('reads the Figma fixture into five columns', () => {
    const model = normalizeAdvancedSankeyData(GRAPH);
    expect(model.circular).toBe(false);
    expect(model.columns.map((c) => c.label)).toEqual(['Source', 'Segment', 'Product', 'Stage', 'Outcome']);
    expect(model.nodes.filter((n) => n.column === 0)).toHaveLength(1);
    expect(model.nodes.find((n) => n.column === 0)?.share).toBe(1);
  });

  it('marks flows into muted nodes as muted', () => {
    const model = normalizeAdvancedSankeyData(GRAPH);
    const mutedIds = new Set(model.nodes.filter((n) => n.muted).map((n) => n.id));
    expect(mutedIds.size).toBeGreaterThan(0);
    for (const link of model.links.filter((l) => mutedIds.has(l.target))) expect(link.muted).toBe(true);
  });

  it('derives columns from depth when nodes carry none', () => {
    const model = normalizeAdvancedSankeyData([
      { source: 'a', target: 'b', value: 3 },
      { source: 'b', target: 'c', value: 3 },
    ]);
    expect(model.nodes.map((n) => [n.id, n.column])).toEqual([
      ['a', 0],
      ['b', 1],
      ['c', 2],
    ]);
  });

  it('flags a cycle instead of drawing it', () => {
    const model = normalizeAdvancedSankeyData([
      { source: 'a', target: 'b', value: 1 },
      { source: 'b', target: 'a', value: 1 },
    ]);
    expect(model.circular).toBe(true);
    expect(model.links).toHaveLength(0);
  });

  it('chains FuseDash rows through every arrangeBy dimension', () => {
    const payload: AdvancedSankeyFusePayload = {
      arrangeBy: ['x', 'y', 'z'],
      display: ['n'],
      mutedValues: ['Z2'],
      data: [
        { x: 'X1', y: 'Y1', z: 'Z1', n: 4 },
        { x: 'X1', y: 'Y1', z: 'Z2', n: 2 },
        { x: 'X1', y: 'Y2', z: 'Z1', n: 1 },
      ],
    };
    const model = normalizeAdvancedSankeyData(payload);
    expect(model.columns).toHaveLength(3);
    expect(model.links.find((l) => l.source === '0:X1' && l.target === '1:Y1')?.value).toBe(6);
    expect(model.nodes.find((n) => n.label === 'Z2')?.muted).toBe(true);
  });

  it('returns an empty model without data', () => {
    expect(normalizeAdvancedSankeyData(null).links).toHaveLength(0);
    expect(normalizeAdvancedSankeyData({ data: [], arrangeBy: ['a', 'b'], display: ['v'] }).links).toHaveLength(0);
  });
});

describe('applyColumnFilters', () => {
  it('keeps only the flows through the chosen node and recomputes shares', () => {
    const model = normalizeAdvancedSankeyData(GRAPH);
    const filtered = applyColumnFilters(model, { 1: 'New' });
    expect(filtered.nodes.filter((n) => n.column === 1).map((n) => n.label)).toEqual(['New']);
    expect(filtered.nodes.find((n) => n.column === 1)?.share).toBe(1);
  });

  it('is a no-op for All', () => {
    const model = normalizeAdvancedSankeyData(GRAPH);
    expect(applyColumnFilters(model, { 1: '' })).toBe(model);
  });
});
