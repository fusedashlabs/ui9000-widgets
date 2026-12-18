import { describe, expect, it } from 'vitest';

import { untangleBySwaps } from '../lib/untangle.js';

interface Node {
  id: string;
  x: number;
  y: number;
  r: number;
}

const node = (id: string, x: number, y: number, r = 2): Node => ({
  id,
  x,
  y,
  r,
});
const spots = (nodes: Node[]) => nodes.map(({ x, y }) => `${x},${y}`).sort();

describe('untangleBySwaps', () => {
  it('trades the places of two like-sized nodes to undo a crossing, keeping the same spots', () => {
    // a–b and c–d cross in the middle of the square.
    const nodes = [node('a', 0, 0), node('b', 100, 100), node('c', 100, 0), node('d', 0, 100)];
    const before = spots(nodes);
    const links = [
      { source: 'a', target: 'b' },
      { source: 'c', target: 'd' },
    ];
    expect(untangleBySwaps(nodes, links, (n) => n.r)).toBeGreaterThan(0);
    expect(spots(nodes)).toEqual(before);
    const at = new Map(nodes.map((n) => [n.id, n]));
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => at.get(id) as Node);
    // The two links now run side by side.
    const side = (o: Node, u: Node, v: Node) => (u.x - o.x) * (v.y - o.y) - (u.y - o.y) * (v.x - o.x);
    expect(side(c, d, a) * side(c, d, b) >= 0 || side(a, b, c) * side(a, b, d) >= 0).toBe(true);
  });

  it('moves a link off a node it runs over', () => {
    // a–b runs straight over c, which sits between them; c's own link goes to d.
    const nodes = [node('a', 0, 0), node('b', 200, 0), node('c', 100, 0), node('d', 100, 100)];
    const links = [
      { source: 'a', target: 'b' },
      { source: 'c', target: 'd' },
    ];
    untangleBySwaps(nodes, links, (n) => n.r);
    const at = new Map(nodes.map((n) => [n.id, n]));
    const [a, b, c] = ['a', 'b', 'c'].map((id) => at.get(id) as Node);
    const t = Math.max(
      0,
      Math.min(1, ((c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2)),
    );
    const gap = Math.hypot(a.x + t * (b.x - a.x) - c.x, a.y + t * (b.y - a.y) - c.y);
    expect(gap).toBeGreaterThan(c.r + 4);
  });

  it('never trades a small node for a much larger one', () => {
    const nodes = [node('a', 0, 0, 1), node('b', 100, 100, 3), node('c', 100, 0, 9), node('d', 0, 100, 27)];
    const links = [
      { source: 'a', target: 'b' },
      { source: 'c', target: 'd' },
    ];
    expect(untangleBySwaps(nodes, links, (n) => n.r)).toBe(0);
    expect(nodes.map(({ x, y }) => [x, y])).toEqual([
      [0, 0],
      [100, 100],
      [100, 0],
      [0, 100],
    ]);
  });

  it('keeps the best linked node in its place', () => {
    // a–b crosses the hub's link to y; moving the hub would undo that, but the hub stays.
    const nodes = [
      node('hub', 0, 0),
      node('x', -100, 0),
      node('y', 0, -100),
      node('z', 0, 100),
      node('a', -10, -50),
      node('b', 100, -50),
    ];
    const links = [
      { source: 'hub', target: 'x' },
      { source: 'hub', target: 'y' },
      { source: 'hub', target: 'z' },
      { source: 'a', target: 'b' },
    ];
    untangleBySwaps(nodes, links, (n) => n.r);
    expect(nodes[0]).toMatchObject({ x: 0, y: 0 });
  });

  it('leaves an untangled layout as it is', () => {
    const nodes = [node('a', 0, 0), node('b', 0, 100), node('c', 100, 0), node('d', 100, 100)];
    const links = [
      { source: 'a', target: 'b' },
      { source: 'c', target: 'd' },
    ];
    expect(untangleBySwaps(nodes, links, (n) => n.r)).toBe(0);
  });
});
