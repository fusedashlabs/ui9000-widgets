/**
 * Fewer crossing links, the layout kept: once the forces have settled, two nodes of about the same
 * size trade places whenever that leaves fewer links crossing each other or running over a node.
 * The nodes keep the spots the forces gave them, only who sits where changes, so the graph keeps
 * its shape, its spacing and where its large and small nodes gather.
 */

export interface UntangleNode {
  id: string;
  x?: number;
  y?: number;
}

export interface UntangleLink {
  source: string;
  target: string;
}

/** Nodes trade places only when the larger is at most this many times the smaller (radius). */
const SWAP_SIZE_RATIO = 2.2;
/** A link over a node counts like this many crossings: it reads as linked to that node. */
const OVER_NODE_WEIGHT = 2;
/** Passes over every pair of nodes, while a pass still finds a better swap. */
const MAX_PASSES = 4;
/** Link-pair and link-node checks the search may make in all; a bigger graph stops sooner. */
const BUDGET = 3_000_000;
/**
 * Hubs hold their place: a node with at least this share of the most links any node has (and at
 * least `HUB_MIN_LINKS`) never trades, so the best linked nodes stay where the forces centred them
 * and only the nodes around them move.
 */
const HUB_SHARE = 1;
const HUB_MIN_LINKS = 3;

export function untangleBySwaps<N extends UntangleNode>(
  nodes: N[],
  links: readonly UntangleLink[],
  radiusOf: (node: N) => number,
  /** Room kept between a link and a node it passes. */
  clearance = 4,
): number {
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const from: number[] = [];
  const to: number[] = [];
  for (const { source, target } of links) {
    const a = index.get(source);
    const b = index.get(target);
    if (a === undefined || b === undefined || a === b) continue;
    from.push(a);
    to.push(b);
  }
  const n = nodes.length;
  const e = from.length;
  if (n < 4 || !e) return 0;
  const xs = Float64Array.from(nodes, (node) => node.x ?? 0);
  const ys = Float64Array.from(nodes, (node) => node.y ?? 0);
  const radii = Float64Array.from(nodes, (node) => radiusOf(node) + clearance);
  const incident: number[][] = Array.from({ length: n }, () => []);
  for (let k = 0; k < e; k += 1) {
    incident[from[k]].push(k);
    incident[to[k]].push(k);
  }

  const crosses = (k: number, m: number): boolean => {
    const a = from[k];
    const b = to[k];
    const c = from[m];
    const d = to[m];
    if (a === c || a === d || b === c || b === d) return false;
    return segmentsCross(xs[a], ys[a], xs[b], ys[b], xs[c], ys[c], xs[d], ys[d]);
  };
  const over = (k: number, v: number): boolean => {
    const a = from[k];
    const b = to[k];
    if (v === a || v === b) return false;
    return segmentNearPoint(xs[a], ys[a], xs[b], ys[b], xs[v], ys[v], radii[v]);
  };

  let budget = BUDGET;
  /** The part of the score that moves when `u` and `v` move: their links, and links over them. */
  const local = (u: number, v: number): number => {
    let score = 0;
    const moved = new Set([...incident[u], ...incident[v]]);
    budget -= moved.size * (e + n) + 2 * e;
    for (const k of moved) {
      for (let m = 0; m < e; m += 1) {
        // A pair of moved links is counted once.
        if (moved.has(m) && m <= k) continue;
        if (crosses(k, m)) score += 1;
      }
      for (let w = 0; w < n; w += 1) if (w !== u && w !== v && over(k, w)) score += OVER_NODE_WEIGHT;
    }
    for (let k = 0; k < e; k += 1) {
      if (moved.has(k)) continue;
      if (over(k, u)) score += OVER_NODE_WEIGHT;
      if (over(k, v)) score += OVER_NODE_WEIGHT;
    }
    // u's links over v and v's over u.
    for (const k of moved) {
      if (over(k, u)) score += OVER_NODE_WEIGHT;
      if (over(k, v)) score += OVER_NODE_WEIGHT;
    }
    return score;
  };
  const swap = (u: number, v: number): void => {
    [xs[u], xs[v]] = [xs[v], xs[u]];
    [ys[u], ys[v]] = [ys[v], ys[u]];
  };

  const radius = nodes.map(radiusOf);
  const mostLinks = Math.max(...incident.map((list) => list.length));
  const hub = incident.map((list) => list.length >= HUB_MIN_LINKS && list.length >= mostLinks * HUB_SHARE);
  // Each node gets an equal share of what is left. Spent from node 0 on, a big graph used it all on the first few
  // nodes and never looked at the rest, so which nodes could trade depended on the order of the data. Taking the
  // share from what is left, not from the whole, keeps the last nodes' share from being eaten by overshoot.
  let swaps = 0;
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    let improved = false;
    for (let u = 0; u < n && budget > 0; u += 1) {
      const floor = Math.max(0, budget - Math.floor(budget / (n - u)));
      for (let v = u + 1; v < n && budget > floor; v += 1) {
        const big = Math.max(radius[u], radius[v]);
        const small = Math.min(radius[u], radius[v]);
        if (big > small * SWAP_SIZE_RATIO) continue;
        if (hub[u] || hub[v]) continue;
        if (!incident[u].length && !incident[v].length) continue;
        const before = local(u, v);
        if (!before) continue;
        swap(u, v);
        if (local(u, v) < before) {
          swaps += 1;
          improved = true;
        } else {
          swap(u, v);
        }
      }
    }
    if (!improved || budget <= 0) break;
  }
  nodes.forEach((node, i) => {
    node.x = xs[i];
    node.y = ys[i];
  });
  return swaps;
}

/** Segments p–q and r–s cross between their ends. */
function segmentsCross(
  px: number,
  py: number,
  qx: number,
  qy: number,
  rx: number,
  ry: number,
  sx: number,
  sy: number,
): boolean {
  const d1 = (sx - rx) * (py - ry) - (sy - ry) * (px - rx);
  const d2 = (sx - rx) * (qy - ry) - (sy - ry) * (qx - rx);
  if (d1 * d2 >= 0) return false;
  const d3 = (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const d4 = (qx - px) * (sy - py) - (qy - py) * (sx - px);
  return d3 * d4 < 0;
}

/** Segment p–q passes within `r` of point c. */
function segmentNearPoint(px: number, py: number, qx: number, qy: number, cx: number, cy: number, r: number): boolean {
  const dx = qx - px;
  const dy = qy - py;
  const length = dx * dx + dy * dy;
  if (!length) return false;
  const t = Math.max(0, Math.min(1, ((cx - px) * dx + (cy - py) * dy) / length));
  return Math.hypot(px + t * dx - cx, py + t * dy - cy) < r;
}
