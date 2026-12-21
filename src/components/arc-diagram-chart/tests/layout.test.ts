import { describe, expect, it } from 'vitest';

import { arcPath, groupSpans, layoutArcDiagram, linkAt, normalizeArcDiagramData } from '../lib/index.js';

const chain = (count: number) =>
  normalizeArcDiagramData(
    Array.from({ length: count - 1 }, (_, i) => ({
      source: `n${i}`,
      target: `n${i + 1}`,
      sourceGroup: i < count / 2 ? 'first' : 'second',
    })),
  );

describe('layoutArcDiagram', () => {
  it('spaces the nodes evenly along a horizontal line and keeps the biggest arc inside the frame', () => {
    const layout = layoutArcDiagram(chain(10), 640, 400, 'horizontal')!;
    const gaps = layout.positions.slice(1).map((p, i) => p - layout.positions[i]!);
    expect(new Set(gaps.map((g) => g.toFixed(6))).size).toBe(1);
    const radius = (layout.positions.at(-1)! - layout.positions[0]!) / 2;
    expect(layout.axis - radius).toBeGreaterThanOrEqual(0);
    expect(layout.positions[0]!).toBeGreaterThan(0);
    expect(layout.positions.at(-1)!).toBeLessThan(640);
  });

  it('turns the line upright in the vertical view and names the nodes only when the rows have room', () => {
    const roomy = layoutArcDiagram(chain(10), 640, 400, 'vertical')!;
    expect(roomy.positions[1]! - roomy.positions[0]!).toBeGreaterThan(0);
    expect(roomy.axis).toBeGreaterThan(roomy.labelWidth + roomy.barMax);
    expect(roomy.showNames).toBe(true);
    expect(layoutArcDiagram(chain(120), 640, 400, 'vertical')!.showNames).toBe(false);
  });

  it('is null without nodes or room', () => {
    expect(layoutArcDiagram(chain(1), 640, 400, 'horizontal')).toBeNull();
    expect(layoutArcDiagram(chain(4), 0, 400, 'horizontal')).toBeNull();
  });
});

describe('groupSpans', () => {
  it('gives each group its run of nodes on the line', () => {
    expect(groupSpans(chain(6))).toEqual([
      { group: 'first', from: 0, to: 3 },
      { group: 'second', from: 4, to: 5 },
    ]);
  });
});

describe('arcPath and linkAt', () => {
  const model = normalizeArcDiagramData([
    { source: 'a', target: 'b' },
    { source: 'b', target: 'c' },
    { source: 'c', target: 'd' },
    { source: 'a', target: 'd' },
  ]);
  const layout = layoutArcDiagram(model, 400, 300, 'horizontal')!;
  const [a, , , d] = layout.positions as [number, number, number, number];
  const top = { x: (a + d) / 2, y: layout.axis - (d - a) / 2 };

  it('draws a half circle above the line from the lower node to the higher', () => {
    expect(arcPath(layout, model.links[3]!)).toBe(
      `M${a},${layout.axis}A${(d - a) / 2},${(d - a) / 2} 0 0 1 ${d},${layout.axis}`,
    );
  });

  it('finds the arc whose circle passes under the pointer, only on its drawn half', () => {
    expect(linkAt(layout, model.links, top.x, top.y + 3)).toBe(3);
    expect(linkAt(layout, model.links, top.x, top.y - 20)).toBe(-1);
    // the mirror point below the line is not drawn
    expect(linkAt(layout, model.links, top.x, layout.axis + (d - a) / 2)).toBe(-1);
  });

  it('skips arcs the span filter hides', () => {
    expect(linkAt(layout, model.links, top.x, top.y, 4)).toBe(-1);
    expect(linkAt(layout, model.links, top.x, top.y, 3)).toBe(3);
  });
});
