import type { DentalJaw } from '../lib/types.js';

/**
 * Tooth outlines, traced from the Figma tooth component (4014:30518) and drawn as smooth closed curves.
 *
 * Every outline is authored in a 100 × 200 box with the roots up: the apex near y = 0, the
 * cemento-enamel junction (CEJ) at y = 120 on the sides, the biting edge at y = 200. `toothPaths`
 * maps that box onto a tooth's own frame: x across the tooth (0 at its middle), y = 0 at the CEJ,
 * the crown below it (0…crown) and the roots above it (−root…0). The lower jaw draws the same frame
 * flipped (`scale(1,-1)`), so its outlines are authored roots-up too.
 *
 * Occlusal outlines (the biting surface seen from above) use a 100 × 100 box centred on 50,50.
 */

type Pt = readonly [number, number];

interface ToothOutline {
  crown: readonly Pt[];
  /** The roots seen from the front; their top runs under the crown so no gap shows at the CEJ. */
  root: readonly Pt[];
  /** The palatal root of upper molars, behind the two buccal ones. */
  backRoot?: readonly Pt[];
}

const UPPER: Record<number, ToothOutline> = {
  1: {
    crown: [[18, 122], [34, 114], [50, 111], [66, 114], [82, 122], [88, 140], [91, 165], [91, 184], [87, 194], [78, 198], [50, 199], [22, 198], [13, 194], [9, 184], [9, 165], [12, 140]],
    root: [[24, 128], [25, 95], [30, 60], [39, 30], [48, 12], [54, 10], [60, 18], [68, 48], [73, 85], [76, 128]],
  },
  2: {
    crown: [[22, 123], [36, 115], [50, 112], [64, 115], [78, 123], [84, 142], [86, 166], [84, 186], [76, 195], [62, 198], [50, 198], [38, 198], [24, 195], [16, 186], [14, 166], [16, 142]],
    root: [[28, 128], [29, 98], [34, 68], [43, 42], [52, 28], [58, 30], [63, 46], [69, 78], [72, 128]],
  },
  3: {
    crown: [[18, 120], [34, 111], [50, 108], [66, 111], [82, 120], [90, 138], [93, 158], [88, 174], [74, 186], [58, 196], [50, 199], [42, 196], [26, 186], [12, 174], [7, 158], [10, 138]],
    root: [[24, 128], [23, 92], [28, 55], [38, 22], [47, 4], [53, 2], [58, 10], [68, 42], [76, 85], [78, 128]],
  },
  4: {
    crown: [[16, 122], [33, 113], [50, 110], [67, 113], [84, 122], [93, 140], [95, 160], [91, 178], [78, 190], [60, 197], [50, 198], [40, 197], [22, 190], [9, 178], [5, 160], [7, 140]],
    root: [[22, 128], [22, 96], [26, 62], [31, 34], [37, 20], [43, 22], [47, 46], [50, 62], [53, 46], [57, 22], [63, 18], [69, 32], [74, 62], [78, 96], [78, 128]],
  },
  5: {
    crown: [[16, 122], [33, 113], [50, 111], [67, 113], [84, 122], [93, 141], [94, 162], [90, 180], [78, 191], [62, 197], [50, 197], [38, 197], [22, 191], [10, 180], [6, 162], [7, 141]],
    root: [[22, 128], [23, 92], [29, 55], [39, 26], [48, 14], [55, 16], [62, 30], [71, 62], [77, 96], [78, 128]],
  },
  6: {
    crown: [[8, 121], [29, 113], [50, 111], [71, 113], [92, 121], [97, 138], [98, 158], [96, 176], [90, 189], [80, 195], [70, 193], [62, 189], [50, 194], [38, 189], [30, 193], [20, 195], [10, 189], [4, 176], [2, 158], [3, 138]],
    root: [[10, 128], [9, 98], [11, 64], [15, 34], [21, 14], [27, 12], [31, 26], [34, 56], [38, 82], [44, 92], [50, 94], [56, 92], [62, 82], [66, 56], [69, 26], [73, 12], [79, 14], [85, 34], [89, 64], [91, 98], [90, 128]],
    backRoot: [[36, 118], [37, 80], [42, 40], [48, 14], [53, 10], [58, 16], [63, 44], [66, 82], [64, 118]],
  },
  7: {
    crown: [[10, 122], [30, 114], [50, 112], [70, 114], [90, 122], [96, 139], [97, 159], [94, 177], [86, 189], [74, 194], [62, 191], [50, 193], [38, 191], [26, 194], [14, 189], [6, 177], [3, 159], [4, 139]],
    root: [[12, 128], [12, 98], [15, 66], [21, 38], [28, 24], [34, 28], [37, 52], [42, 76], [50, 84], [58, 76], [63, 52], [66, 28], [72, 24], [79, 38], [85, 66], [88, 98], [88, 128]],
    backRoot: [[38, 118], [40, 80], [45, 44], [50, 26], [55, 30], [60, 50], [63, 84], [62, 118]],
  },
  8: {
    crown: [[14, 122], [32, 115], [50, 113], [68, 115], [86, 122], [93, 140], [94, 162], [88, 182], [74, 193], [50, 195], [26, 193], [12, 182], [6, 162], [7, 140]],
    root: [[14, 128], [16, 98], [22, 70], [32, 48], [42, 40], [48, 44], [50, 54], [52, 44], [58, 40], [68, 48], [78, 70], [84, 98], [86, 128]],
  },
};

const LOWER: Record<number, ToothOutline> = {
  1: {
    crown: [[26, 122], [38, 115], [50, 113], [62, 115], [74, 122], [78, 145], [79, 172], [78, 194], [66, 198], [50, 198], [34, 198], [22, 194], [21, 172], [22, 145]],
    root: [[32, 128], [33, 92], [38, 56], [45, 26], [50, 12], [55, 26], [62, 56], [67, 92], [68, 128]],
  },
  2: {
    crown: [[24, 122], [37, 115], [50, 113], [63, 115], [76, 122], [80, 146], [81, 172], [80, 194], [67, 198], [50, 198], [33, 198], [20, 194], [19, 172], [20, 146]],
    root: [[30, 128], [31, 92], [36, 54], [44, 22], [50, 8], [56, 22], [64, 54], [69, 92], [70, 128]],
  },
  3: {
    crown: [[20, 120], [35, 111], [50, 108], [65, 111], [80, 120], [89, 140], [91, 160], [86, 176], [72, 188], [57, 197], [50, 199], [43, 197], [28, 188], [14, 176], [9, 160], [11, 140]],
    root: [[24, 128], [24, 90], [29, 52], [38, 20], [48, 2], [55, 8], [64, 36], [74, 80], [76, 128]],
  },
  4: {
    crown: [[18, 122], [34, 113], [50, 111], [66, 113], [82, 122], [91, 141], [93, 162], [88, 180], [76, 191], [60, 197], [50, 198], [40, 197], [24, 191], [12, 180], [7, 162], [9, 141]],
    root: [[24, 128], [25, 92], [31, 56], [40, 26], [49, 12], [56, 18], [64, 42], [72, 82], [76, 128]],
  },
  5: {
    crown: [[16, 122], [33, 113], [50, 111], [67, 113], [84, 122], [93, 141], [94, 163], [89, 181], [77, 192], [62, 197], [50, 198], [38, 197], [23, 192], [11, 181], [6, 163], [7, 141]],
    root: [[22, 128], [23, 92], [29, 56], [39, 28], [48, 16], [56, 20], [64, 40], [72, 80], [78, 128]],
  },
  6: {
    crown: [[8, 120], [29, 113], [50, 111], [71, 113], [92, 120], [97, 140], [98, 162], [93, 182], [84, 194], [74, 194], [66, 188], [58, 195], [50, 190], [42, 195], [34, 188], [26, 194], [16, 194], [7, 182], [2, 162], [3, 140]],
    root: [[10, 128], [9, 96], [11, 60], [15, 28], [21, 10], [28, 10], [32, 30], [36, 64], [42, 88], [50, 94], [58, 88], [64, 64], [68, 30], [72, 10], [79, 10], [85, 28], [89, 60], [91, 96], [90, 128]],
  },
  7: {
    crown: [[10, 121], [30, 114], [50, 112], [70, 114], [90, 121], [96, 140], [97, 162], [92, 182], [80, 194], [66, 193], [50, 188], [34, 193], [20, 194], [8, 182], [3, 162], [4, 140]],
    root: [[12, 128], [12, 96], [15, 62], [21, 34], [28, 22], [34, 26], [38, 52], [44, 78], [50, 84], [56, 78], [62, 52], [66, 26], [72, 22], [79, 34], [85, 62], [88, 96], [88, 128]],
  },
  8: {
    crown: [[12, 121], [31, 114], [50, 112], [69, 114], [88, 121], [94, 140], [95, 162], [89, 182], [76, 193], [50, 195], [24, 193], [11, 182], [5, 162], [6, 140]],
    root: [[14, 128], [16, 98], [22, 70], [32, 48], [42, 40], [48, 44], [50, 54], [52, 44], [58, 40], [68, 48], [78, 70], [84, 98], [86, 128]],
  },
};

/** Biting surfaces, 100 × 100, buccal at the top. */
const OCCLUSAL: Record<number, readonly Pt[]> = {
  1: [[6, 46], [14, 30], [32, 24], [50, 23], [68, 24], [86, 30], [94, 46], [86, 62], [66, 72], [50, 74], [34, 72], [14, 62]],
  2: [[10, 46], [18, 32], [34, 26], [50, 25], [66, 26], [82, 32], [90, 46], [82, 62], [64, 72], [50, 74], [36, 72], [18, 62]],
  3: [[8, 50], [22, 28], [40, 16], [50, 14], [60, 16], [78, 28], [92, 50], [78, 72], [60, 84], [50, 86], [40, 84], [22, 72]],
  4: [[8, 50], [14, 26], [32, 12], [50, 9], [68, 12], [86, 26], [92, 50], [86, 74], [68, 88], [50, 91], [32, 88], [14, 74]],
  5: [[8, 50], [14, 27], [32, 13], [50, 10], [68, 13], [86, 27], [92, 50], [86, 73], [68, 87], [50, 90], [32, 87], [14, 73]],
  6: [[5, 38], [12, 16], [32, 6], [56, 6], [80, 10], [93, 24], [97, 48], [92, 76], [76, 92], [50, 96], [26, 93], [10, 80], [4, 60]],
  7: [[6, 40], [13, 18], [33, 8], [56, 8], [79, 12], [92, 26], [95, 50], [90, 76], [74, 91], [50, 94], [27, 91], [11, 78], [5, 60]],
  8: [[8, 44], [14, 20], [34, 9], [58, 9], [80, 16], [92, 34], [94, 56], [86, 80], [64, 93], [40, 93], [18, 84], [8, 66]],
};

/** Grooves and pits of the biting surface, by tooth position (100 × 100 box). */
const FISSURES: Record<number, { grooves: string; pits: readonly Pt[] }> = {
  1: { grooves: 'M22,44 C40,51 60,51 78,44', pits: [] },
  2: { grooves: 'M24,45 C40,51 60,51 76,45', pits: [] },
  3: { grooves: 'M50,30 C48,44 52,56 50,70', pits: [] },
  4: { grooves: 'M28,50 C40,44 60,56 72,50', pits: [[30, 50], [70, 50]] },
  5: { grooves: 'M28,50 C40,45 60,55 72,50', pits: [[30, 50], [70, 50]] },
  6: {
    grooves: 'M26,50 C34,44 42,56 51,50 C60,44 67,55 76,48 M50,49 C48,42 47,36 45,29 M53,51 C55,58 57,64 59,71 M66,50 C70,55 73,59 77,63',
    pits: [[36, 48], [51, 50], [66, 49]],
  },
  7: {
    grooves: 'M28,50 C36,45 44,55 52,50 C60,45 66,54 74,49 M51,49 C50,43 48,37 47,31 M53,51 C54,58 55,64 56,70',
    pits: [[38, 49], [52, 50], [65, 50]],
  },
  8: { grooves: 'M32,50 C42,46 56,54 68,48 M50,49 C49,43 48,39 47,34', pits: [[50, 50]] },
};

/** Cusp tips, where the biting surface catches the light (100 × 100 box). */
const CUSPS: Record<number, readonly Pt[]> = {
  1: [[50, 40]],
  2: [[50, 42]],
  3: [[50, 36]],
  4: [[50, 30], [50, 70]],
  5: [[50, 30], [50, 70]],
  6: [[30, 28], [68, 26], [32, 72], [70, 72]],
  7: [[30, 30], [68, 28], [34, 72], [68, 72]],
  8: [[34, 32], [66, 32], [50, 72]],
};

const f = (n: number): string => (Math.round(n * 100) / 100).toString();

/** A closed Catmull-Rom curve through the points, as cubic Béziers. */
function smoothClosed(points: readonly Pt[]): string {
  const n = points.length;
  const at = (i: number): Pt => points[((i % n) + n) % n]!;
  let d = `M${f(at(0)[0])},${f(at(0)[1])}`;
  for (let i = 0; i < n; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${f(c1x)},${f(c1y)} ${f(c2x)},${f(c2y)} ${f(p2[0])},${f(p2[1])}`;
  }
  return `${d} Z`;
}

/** An open Catmull-Rom curve; `join` continues a path with `L` instead of starting one with `M`. */
export function smoothOpen(points: ReadonlyArray<readonly [number, number]>, join = false): string {
  if (!points.length) return '';
  const first = points[0]!;
  let d = `${join ? 'L' : 'M'}${f(first[0])},${f(first[1])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(i - 1, 0)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(i + 2, points.length - 1)]!;
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
  }
  return d;
}

const CEJ = 120;

/**
 * The crown narrows to its root at the neck: its two CEJ corners (points 0 and 4) and the points
 * between them move in to the root's width, so the crown bulges out below the neck as in the Figma
 * teeth instead of sitting on a narrower root.
 */
function necked(outline: ToothOutline): ToothOutline {
  const left = outline.root[0]![0] - 1;
  const right = outline.root[outline.root.length - 1]![0] + 1;
  const crown = outline.crown.map((p, i): Pt => {
    if (i === 0) return [Math.max(p[0], left), p[1]];
    if (i === 4) return [Math.min(p[0], right), p[1]];
    if (i === 1) return [Math.max(p[0], (left + 50) / 2), p[1]];
    if (i === 3) return [Math.min(p[0], (right + 50) / 2), p[1]];
    return p;
  });
  return { ...outline, crown };
}

export interface ToothPaths {
  crown: string;
  root: string;
  backRoot: string;
}

/**
 * A tooth's outlines in its own frame (see the file comment). `w` is the tooth's width, `crown`
 * and `root` the heights below and above the CEJ that the box's 80 and 120 units map onto.
 */
export function toothPaths(jaw: DentalJaw, position: number, w: number, crown: number, root: number): ToothPaths {
  const outline = necked((jaw === 'upper' ? UPPER : LOWER)[position] ?? UPPER[5]!);
  const map = (points: readonly Pt[]): Pt[] =>
    points.map(([x, y]) => [((x - 50) / 100) * w, y <= CEJ ? ((y - CEJ) / CEJ) * root : ((y - CEJ) / (200 - CEJ)) * crown]);
  return {
    crown: smoothClosed(map(outline.crown)),
    root: smoothClosed(map(outline.root)),
    backRoot: outline.backRoot ? smoothClosed(map(outline.backRoot)) : '',
  };
}

/** An implant fixture in place of the root: a tapered screw and its threads. */
export function implantPaths(w: number, r: number): { body: string; threads: string } {
  const top = 0.27 * w;
  const tip = 0.15 * w;
  const body = [
    `M${f(-top)},${f(0.06 * r)}`,
    `L${f(-tip)},${f(-0.88 * r)}`,
    `Q0,${f(-r)} ${f(tip)},${f(-0.88 * r)}`,
    `L${f(top)},${f(0.06 * r)}`,
    'Z',
  ].join(' ');
  const threads: string[] = [];
  const count = 7;
  for (let i = 1; i <= count; i += 1) {
    const y = (-0.86 * r * i) / (count + 0.5);
    const half = top + ((tip - top) * i) / (count + 0.5);
    threads.push(`M${f(-half - 0.04 * w)},${f(y + 0.03 * r)} L${f(half + 0.04 * w)},${f(y - 0.03 * r)}`);
  }
  return { body, threads: threads.join(' ') };
}

export interface OcclusalPaths {
  outline: string;
  grooves: string;
  pits: Array<{ x: number; y: number; r: number }>;
  cusps: Array<{ x: number; y: number; r: number }>;
}

/** The biting surface, centred on 0,0: `w` across the arch, `d` front to back. */
export function occlusalPaths(position: number, w: number, d: number): OcclusalPaths {
  const outline = OCCLUSAL[position] ?? OCCLUSAL[5]!;
  const fissure = FISSURES[position] ?? FISSURES[5]!;
  const sx = w / 100;
  const sy = d / 100;
  const grooves = fissure.grooves.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, (_, x: string, y: string) =>
    `${f((Number(x) - 50) * sx)},${f((Number(y) - 50) * sy)}`,
  );
  return {
    outline: smoothClosed(outline.map(([x, y]) => [(x - 50) * sx, (y - 50) * sy])),
    grooves,
    pits: fissure.pits.map(([x, y]) => ({ x: (x - 50) * sx, y: (y - 50) * sy, r: Math.max(Math.min(w, d) * 0.045, 0.8) })),
    cusps: (CUSPS[position] ?? CUSPS[5]!).map(([x, y]) => ({
      x: (x - 50) * sx,
      y: (y - 50) * sy,
      r: Math.max(Math.min(w, d) * ((CUSPS[position]?.length ?? 2) > 2 ? 0.2 : 0.26), 1.2),
    })),
  };
}
