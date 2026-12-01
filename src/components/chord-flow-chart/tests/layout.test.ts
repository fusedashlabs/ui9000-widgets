import { describe, expect, it } from 'vitest';

import { OTHER_LABEL, layoutChordFlow, normalizeChordFlowData, spreadLabels } from '../lib/index.js';

const flows = (n: number) =>
  normalizeChordFlowData(
    Array.from({ length: n }, (_, i) => ({ source: `Source ${i + 1}`, target: i % 2 ? 'Odd' : 'Even', value: 30 - i })),
  );

describe('layoutChordFlow', () => {
  it('gives each node an arc as long as its share, on both sides', () => {
    const layout = layoutChordFlow(flows(6), 640, 360, 3)!;
    for (const nodes of [layout.sources, layout.targets]) {
      const perUnit = (nodes[0]!.end - nodes[0]!.start) / nodes[0]!.value;
      for (const node of nodes) expect((node.end - node.start) / node.value).toBeCloseTo(perUnit, 9);
    }
    expect(layout.ribbons.reduce((sum, r) => sum + r.value, 0)).toBe(layout.total);
  });

  it('puts sources on the left half and targets on the right', () => {
    const layout = layoutChordFlow(flows(4), 640, 360, 3)!;
    expect(layout.sources.every((n) => n.start > Math.PI && n.end < Math.PI * 2)).toBe(true);
    expect(layout.targets.every((n) => n.start > 0 && n.end < Math.PI)).toBe(true);
    expect(layout.leftTextX).toBeLessThan(layout.cx);
    expect(layout.rightTextX).toBeGreaterThan(layout.cx);
  });

  it('spreads each ribbon over its own slice of both arcs', () => {
    const layout = layoutChordFlow(flows(4), 640, 360, 3)!;
    for (const ribbon of layout.ribbons) {
      expect(ribbon.s1).toBeGreaterThan(ribbon.s0);
      expect(ribbon.t1).toBeGreaterThan(ribbon.t0);
      expect(ribbon.s0).toBeGreaterThanOrEqual(ribbon.source.start - 1e-9);
      expect(ribbon.t1).toBeLessThanOrEqual(ribbon.target.end + 1e-9);
    }
  });

  it('folds the smallest sources into Other when the rows do not fit', () => {
    const layout = layoutChordFlow(flows(40), 640, 220, 3)!;
    expect(layout.sources.length).toBeLessThan(40);
    const other = layout.sources.at(-1)!;
    expect(other.name).toBe(OTHER_LABEL);
    expect(other.isOther).toBe(true);
    expect(layout.total).toBe(flows(40).links.reduce((sum, l) => sum + l.value, 0));
  });

  it('drops words from labels before it shrinks the disc', () => {
    const wide = layoutChordFlow(flows(4), 800, 400, 3)!;
    const narrow = layoutChordFlow(flows(4), 260, 400, 3)!;
    expect(wide.tier).toBe('full');
    expect(narrow.tier).not.toBe('full');
    expect(narrow.radius).toBeGreaterThan(16);
  });

  it('is null without flows or room', () => {
    expect(layoutChordFlow(flows(0), 640, 360, 3)).toBeNull();
    expect(layoutChordFlow(flows(2), 0, 360, 3)).toBeNull();
  });
});

describe('spreadLabels', () => {
  it('keeps labels a line apart inside the bounds', () => {
    const out = spreadLabels([10, 11, 12, 13], 14, 8, 100);
    for (let i = 1; i < out.length; i += 1) expect(out[i]! - out[i - 1]!).toBeGreaterThanOrEqual(14 - 1e-9);
    expect(Math.min(...out)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...out)).toBeLessThanOrEqual(100);
  });
});
