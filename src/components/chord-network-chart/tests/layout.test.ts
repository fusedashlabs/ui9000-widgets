import { describe, expect, it } from 'vitest';

import { OTHER_LABEL } from '../../chord-flow-chart/lib/index.js';
import { layoutChordNetwork, normalizeChordNetworkData } from '../lib/index.js';

const network = (sources: number, targets: number) =>
  normalizeChordNetworkData(
    Array.from({ length: sources * 2 }, (_, i) => ({
      source: `S${i % sources}`,
      target: `T${(i * 3) % targets}`,
      value: 1 + (i % 7),
      category: i % 2 ? 'odd' : 'even',
    })),
  );

describe('layoutChordNetwork', () => {
  it('gives every node a slot of the same size, sources left and targets right', () => {
    const layout = layoutChordNetwork(network(8, 5), 640, 480)!;
    expect(new Set(layout.nodesA.map((n) => n.halfSlot)).size).toBe(1);
    expect(layout.nodesA.every((n) => n.angle > Math.PI)).toBe(true);
    expect(layout.nodesB.every((n) => n.angle < Math.PI)).toBe(true);
  });

  it('keeps each category together, in the order the data names them', () => {
    const layout = layoutChordNetwork(network(8, 5), 640, 480)!;
    const run = layout.nodesA.map((n) => n.category);
    expect(run.join()).toBe([...run].sort((a, b) => (a === run[0] ? -1 : b === run[0] ? 1 : 0)).join());
  });

  it('names the nodes at the rim only when they fit', () => {
    expect(layoutChordNetwork(network(8, 5), 640, 480)!.showLabels).toBe(true);
    expect(layoutChordNetwork(network(120, 80), 640, 480)!.showLabels).toBe(false);
    expect(layoutChordNetwork(network(8, 5), 200, 200)!.showLabels).toBe(false);
  });

  it('folds the smallest into Other past the slots the circle holds, keeping the total', () => {
    const model = network(300, 5);
    const layout = layoutChordNetwork(model, 360, 360)!;
    expect(layout.nodesA.length).toBeLessThan(300);
    const other = layout.nodesA.at(-1)!;
    expect(other.name).toBe(OTHER_LABEL);
    expect(other.isOther).toBe(true);
    expect(layout.nodesA.reduce((sum, n) => sum + n.total, 0)).toBe(model.sources.reduce((sum, n) => sum + n.total, 0));
  });

  it('counts each node’s connections', () => {
    const layout = layoutChordNetwork(network(4, 3), 640, 480)!;
    for (const node of [...layout.nodesA, ...layout.nodesB]) {
      expect(node.connections).toBe(layout.neighbours.get(node.key)?.size);
    }
  });

  it('is null without links or room', () => {
    expect(layoutChordNetwork(network(0, 0), 640, 480)).toBeNull();
    expect(layoutChordNetwork(network(4, 3), 0, 480)).toBeNull();
  });
});
