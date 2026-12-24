import type { DentalModel, DentalSites, DentalToothDatum, ToothType } from '../lib/types.js';

/** Below this the chart is laid out at this size and scaled down by the SVG viewBox. */
export const MIN_FRONT = { width: 520, height: 300 } as const;
export const MIN_ARCH = { width: 260, height: 300 } as const;

const PAD_X = 8;
const NUMBER_ROW = 22;
const GROUP_ROW = 20;
const GAP = 4;

/** Share of a tooth slot the tooth is wide, by FDI position 1…8. */
const WIDTH: readonly number[] = [0, 0.78, 0.64, 0.7, 0.7, 0.7, 0.94, 0.9, 0.82];
const LOWER_WIDTH: readonly number[] = [0, 0.6, 0.62, 0.68, 0.7, 0.7, 0.94, 0.92, 0.84];

/** Crown and root as shares of the tallest tooth's height. */
const PROPORTIONS: Record<ToothType, { crown: number; root: number }> = {
  incisor: { crown: 0.36, root: 0.58 },
  canine: { crown: 0.37, root: 0.63 },
  premolar: { crown: 0.32, root: 0.56 },
  molar: { crown: 0.3, root: 0.5 },
};

/** A premolar root is about 14 mm: the scale the perio lines are drawn at. */
const REFERENCE_ROOT_MM = 14;

/** Probing depths from this many millimetres are pockets (4 mm and deeper is the usual clinical line). */
export const POCKET_MM = 4;

/** Where the three buccal sites sit across a tooth, viewer's left to right, as shares of its width. */
const SITE_OFFSETS = [-0.28, 0, 0.28] as const;

export interface FrontSite {
  x: number;
  gm: number;
  pd: number | null;
  /** The probing depth is at least `POCKET_MM`: the site is filled as a pocket. */
  deep: boolean;
}

export interface FrontTooth {
  tooth: DentalToothDatum;
  /** Centre of the tooth's slot. */
  x: number;
  slot: number;
  width: number;
  cej: number;
  crown: number;
  root: number;
  /** +1: the crown hangs below the CEJ (upper jaw); −1: it stands above (lower jaw). */
  dir: 1 | -1;
  occlusal: { y: number; width: number; depth: number };
  labelY: number;
  /** The buccal sites, viewer's left to right, when the tooth has perio data. */
  sites: FrontSite[] | null;
}

export interface FrontGroup {
  label: string;
  x: number;
  width: number;
  y: number;
}

export interface FrontLayout {
  width: number;
  height: number;
  teeth: FrontTooth[];
  groups: FrontGroup[];
  /** Polyline path data per jaw. */
  gingivalMargin: string;
  probingDepth: string;
  /** Closed areas between the two lines: the pockets. */
  pockets: string;
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

/** Sites in screen order. The data gives distal, mid, mesial; on the patient's left, mesial is on the viewer's left. */
function screenOrder(sites: DentalSites, side: 'right' | 'left'): DentalSites {
  return side === 'right' ? sites : [sites[2], sites[1], sites[0]];
}

export function layoutFront(model: DentalModel, width: number, height: number): FrontLayout {
  const W = Math.max(width, MIN_FRONT.width);
  const H = Math.max(height, MIN_FRONT.height);
  const slot = (W - PAD_X * 2) / 16;
  const occlusalRow = Math.min(Math.max(slot * 0.72, 10), 40);
  const room = H - NUMBER_ROW * 2 - GROUP_ROW - GAP * 4;
  const toothHeight = Math.max(Math.min((room - occlusalRow * 2) / 2, slot * 2.9), 24);
  const used = toothHeight * 2 + occlusalRow * 2 + NUMBER_ROW * 2 + GROUP_ROW + GAP * 4;
  const top = (H - used) / 2;

  const upperPlane = top + toothHeight;
  const upperOcclusal = upperPlane + GAP + occlusalRow / 2;
  const upperLabel = upperPlane + GAP * 2 + occlusalRow + NUMBER_ROW / 2;
  const groupY = upperPlane + GAP * 2 + occlusalRow + NUMBER_ROW + GROUP_ROW / 2;
  const lowerLabel = groupY + GROUP_ROW / 2 + NUMBER_ROW / 2;
  const lowerOcclusal = lowerLabel + NUMBER_ROW / 2 + GAP + occlusalRow / 2;
  const lowerPlane = lowerOcclusal + occlusalRow / 2 + GAP;
  const mm = (toothHeight * PROPORTIONS.premolar.root) / REFERENCE_ROOT_MM;

  const teeth = model.teeth.map((tooth, index): FrontTooth => {
    const column = index % 16;
    const upper = tooth.jaw === 'upper';
    const x = PAD_X + slot * (column + 0.5);
    const share = (upper ? WIDTH : LOWER_WIDTH)[tooth.position] ?? 0.7;
    const toothWidth = slot * share;
    const { crown: crownShare, root: rootShare } = PROPORTIONS[tooth.type];
    const crown = toothHeight * crownShare;
    const root = toothHeight * rootShare;
    const dir: 1 | -1 = upper ? 1 : -1;
    const cej = upper ? upperPlane - crown : lowerPlane + crown;

    let sites: FrontSite[] | null = null;
    if (!tooth.missing && (tooth.gingivalMargin || tooth.probingDepth)) {
      const gm = screenOrder(tooth.gingivalMargin ?? [0, 0, 0], tooth.side);
      const pd = tooth.probingDepth ? screenOrder(tooth.probingDepth, tooth.side) : null;
      // never past the apex, so a wrong figure cannot draw outside the tooth
      const limit = root * 1.05;
      sites = SITE_OFFSETS.map((offset, k) => {
        const gmShift = Math.max(Math.min(gm[k]! * mm, limit), -crown);
        const pdShift = pd ? Math.min(gmShift + Math.max(pd[k]!, 0) * mm, limit) : null;
        return {
          x: r1(x + offset * toothWidth),
          gm: r1(cej - dir * gmShift),
          pd: pdShift === null ? null : r1(cej - dir * pdShift),
          deep: pd !== null && pd[k]! >= POCKET_MM,
        };
      });
    }

    return {
      tooth,
      x,
      slot,
      width: toothWidth,
      cej,
      crown,
      root,
      dir,
      occlusal: { y: upper ? upperOcclusal : lowerOcclusal, width: toothWidth * 0.92, depth: occlusalRow * 0.9 },
      labelY: upper ? upperLabel : lowerLabel,
      sites,
    };
  });

  const perio = perioPaths(teeth);
  return { width: W, height: H, teeth, groups: frontGroups(slot, groupY), ...perio };
}

/** Molar · Premolar · Canine · Incisors · Canine · Premolar · Molar, each under its teeth. */
function frontGroups(slot: number, y: number): FrontGroup[] {
  const spans: Array<[string, number]> = [
    ['Molar', 3],
    ['Premolar', 2],
    ['Canine', 1],
    ['Incisors', 4],
    ['Canine', 1],
    ['Premolar', 2],
    ['Molar', 3],
  ];
  const groups: FrontGroup[] = [];
  let column = 0;
  for (const [label, span] of spans) {
    groups.push({ label, x: PAD_X + slot * (column + span / 2), width: slot * span, y });
    column += span;
  }
  return groups;
}

/** Lines through neighbouring teeth with data; a tooth without data breaks them. */
function perioPaths(teeth: FrontTooth[]): Pick<FrontLayout, 'gingivalMargin' | 'probingDepth' | 'pockets'> {
  const gm: string[] = [];
  const pd: string[] = [];
  const pockets: string[] = [];
  for (const jaw of [teeth.slice(0, 16), teeth.slice(16)]) {
    let run: FrontSite[] = [];
    const flush = (): void => {
      if (run.length) {
        gm.push(polyline(run.map((s) => [s.x, s.gm])));
        for (const piece of probedStretches(run)) {
          pd.push(polyline(piece.map((s) => [s.x, s.pd!])));
          for (const pocket of deepStretches(piece)) {
            const margin = pocket.map((s): [number, number] => [s.x, s.gm]);
            const depth = pocket.map((s): [number, number] => [s.x, s.pd!]);
            pockets.push(`${polyline([...margin, ...depth.reverse()])} Z`);
          }
        }
      }
      run = [];
    };
    for (const tooth of jaw) {
      if (tooth.sites) run.push(...tooth.sites);
      else flush();
    }
    flush();
  }
  return { gingivalMargin: gm.join(' '), probingDepth: pd.join(' '), pockets: pockets.join(' ') };
}

/** Each run of deep sites with the shallower site on either side, so the pocket tapers into its neighbours. */
function deepStretches(piece: FrontSite[]): FrontSite[][] {
  const out: FrontSite[][] = [];
  let i = 0;
  while (i < piece.length) {
    if (!piece[i]!.deep) {
      i += 1;
      continue;
    }
    let j = i;
    while (j + 1 < piece.length && piece[j + 1]!.deep) j += 1;
    out.push(piece.slice(Math.max(i - 1, 0), Math.min(j + 2, piece.length)));
    i = j + 1;
  }
  return out;
}

/** The stretches of a run where every site has a probing depth. */
function probedStretches(run: FrontSite[]): FrontSite[][] {
  const pieces: FrontSite[][] = [];
  let piece: FrontSite[] = [];
  for (const site of run) {
    if (site.pd === null) {
      if (piece.length) pieces.push(piece);
      piece = [];
    } else {
      piece.push(site);
    }
  }
  if (piece.length) pieces.push(piece);
  return pieces;
}

function polyline(points: Array<[number, number]>): string {
  return points.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
}

export interface ArchTooth {
  tooth: DentalToothDatum;
  x: number;
  y: number;
  /** Degrees: the tooth's mesiodistal axis follows the arch. */
  angle: number;
  width: number;
  depth: number;
  labelX: number;
  labelY: number;
}

export interface ArchLayout {
  width: number;
  height: number;
  teeth: ArchTooth[];
}

/** How much arch each tooth takes, by FDI position 1…8. */
const ARCH_WEIGHT: readonly number[] = [0, 0.74, 0.64, 0.7, 0.68, 0.68, 0.92, 0.88, 0.8];
/** Gap (radians) where the upper and lower arches meet, at the back of the mouth. */
const ARCH_GAP = 0.07;
const LABEL_ROOM = 26;
const LABEL_OFFSET = 14;

/**
 * The occlusal view: the upper arch over the top of an oval and the lower arch under it, incisors
 * at the top and bottom, molars where they meet; numbers outside.
 */
export function layoutArch(model: DentalModel, width: number, height: number): ArchLayout {
  const W = Math.max(width, MIN_ARCH.width);
  const H = Math.max(height, MIN_ARCH.height);
  const cx = W / 2;
  const cy = H / 2;
  const ry = H / 2 - LABEL_ROOM - 4;
  const rx = Math.max(Math.min(W / 2 - LABEL_ROOM - 4, ry * 0.78), 40);

  const point = (t: number): [number, number] => [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  const place = (teeth: DentalToothDatum[], from: number, to: number): ArchTooth[] => {
    const lengths = arcTable(rx, ry, from, to);
    const total = lengths[lengths.length - 1]!;
    const weights = teeth.map((t) => ARCH_WEIGHT[t.position] ?? 0.7);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    let before = 0;
    return teeth.map((tooth, i) => {
      const w = weights[i]!;
      const at = ((before + w / 2) / weightSum) * total;
      before += w;
      const t = invertArc(lengths, at, from, to);
      const [px, py] = point(t);
      // outward normal of the ellipse at t
      const nx = Math.cos(t) / rx;
      const ny = Math.sin(t) / ry;
      const norm = Math.hypot(nx, ny) || 1;
      const ux = nx / norm;
      const uy = ny / norm;
      const size = (w / weightSum) * total * 0.9;
      const depth = size * 0.95;
      const angle = (Math.atan2(ry * Math.cos(t), -rx * Math.sin(t)) * 180) / Math.PI;
      return {
        tooth,
        x: r1(px - ux * depth * 0.5),
        y: r1(py - uy * depth * 0.5),
        angle: r1(angle),
        width: r1(size),
        depth: r1(depth),
        labelX: r1(px + ux * LABEL_OFFSET),
        labelY: r1(py + uy * LABEL_OFFSET),
      };
    });
  };

  const upper = place(model.teeth.slice(0, 16), Math.PI + ARCH_GAP, Math.PI * 2 - ARCH_GAP);
  const lower = place(model.teeth.slice(16), Math.PI - ARCH_GAP, ARCH_GAP);
  return { width: W, height: H, teeth: [...upper, ...lower] };
}

const ARC_STEPS = 240;

/** Cumulative arc length of the ellipse from `from` to `to` (either direction), sampled. */
function arcTable(rx: number, ry: number, from: number, to: number): number[] {
  const out = [0];
  const step = (to - from) / ARC_STEPS;
  for (let i = 1; i <= ARC_STEPS; i += 1) {
    const t = from + step * (i - 0.5);
    out.push(out[i - 1]! + Math.hypot(rx * Math.sin(t), ry * Math.cos(t)) * Math.abs(step));
  }
  return out;
}

function invertArc(lengths: number[], at: number, from: number, to: number): number {
  let lo = 0;
  let hi = lengths.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid]! < at) lo = mid;
    else hi = mid;
  }
  const span = lengths[hi]! - lengths[lo]! || 1;
  const k = lo + (at - lengths[lo]!) / span;
  return from + ((to - from) * k) / ARC_STEPS;
}
