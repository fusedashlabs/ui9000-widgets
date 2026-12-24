import type { DentalModel, DentalSites, DentalToothDatum } from '../lib/types.js';
import { smoothOpen } from './shapes.js';

/** Below this the chart is laid out at this size and scaled down by the SVG viewBox. */
export const MIN_FRONT = { width: 520, height: 300 } as const;
export const MIN_ARCH = { width: 280, height: 360 } as const;

const PAD_X = 8;
const NUMBER_ROW = 22;
const GROUP_ROW = 20;
const GAP = 4;

/**
 * Share of a tooth slot the tooth is wide, by FDI position 1…8, in the proportions of the Figma tooth
 * boxes (62, 52, 62, 51, 49, 74, 68, 64 px wide), the first molar filling its slot.
 */
const WIDTH: readonly number[] = [0, 0.88, 0.76, 0.86, 0.74, 0.72, 1, 0.95, 0.9];
const LOWER_WIDTH: readonly number[] = [0, 0.7, 0.74, 0.84, 0.74, 0.74, 1, 0.96, 0.92];

/** Every tooth sits in the same box: 40 % crown below the CEJ, 60 % for the roots (the outlines set the apex). */
const CROWN_SHARE = 0.4;
const ROOT_SHARE = 0.6;

/** A premolar root fills about 87 % of the root box and is about 14 mm long: the scale of the perio lines. */
const REFERENCE_ROOT = { share: 0.87, mm: 14 } as const;

/** Probing depths from this many millimetres are pockets (4 mm and deeper is the usual clinical line). */
export const POCKET_MM = 4;

/** The facial CEJ arches towards the apex mid-tooth: how far, as a share of the crown (Figma: 10 of 80). */
const CEJ_ARCH = 0.12;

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
  /** The patient's left is drawn mirrored, so both sides lean the same way towards the midline. */
  mirror: boolean;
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
  /** Smooth curves through the sites, both jaws. */
  gingivalMargin: string;
  probingDepth: string;
  /** Closed areas between the two lines where the pockets are deep, both jaws. */
  pockets: string;
  /** The same pockets per jaw: their gradient runs from the deep end. */
  jawPockets: { upper: string; lower: string };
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
  const occlusalRow = Math.min(Math.max(slot * 0.82, 10), 52);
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
  const mm = (toothHeight * ROOT_SHARE * REFERENCE_ROOT.share) / REFERENCE_ROOT.mm;

  const teeth = model.teeth.map((tooth, index): FrontTooth => {
    const column = index % 16;
    const upper = tooth.jaw === 'upper';
    const x = PAD_X + slot * (column + 0.5);
    const share = (upper ? WIDTH : LOWER_WIDTH)[tooth.position] ?? 0.7;
    const toothWidth = slot * share;
    const crown = toothHeight * CROWN_SHARE;
    const root = toothHeight * ROOT_SHARE;
    const dir: 1 | -1 = upper ? 1 : -1;
    const cej = upper ? upperPlane - crown : lowerPlane + crown;

    let sites: FrontSite[] | null = null;
    if (!tooth.missing && (tooth.gingivalMargin || tooth.probingDepth)) {
      const gm = screenOrder(tooth.gingivalMargin ?? [0, 0, 0], tooth.side);
      const pd = tooth.probingDepth ? screenOrder(tooth.probingDepth, tooth.side) : null;
      // never past the apex, so a wrong figure cannot draw outside the tooth
      const limit = root * 1.05;
      sites = SITE_OFFSETS.map((offset, k) => {
        const arch = k === 1 ? crown * CEJ_ARCH : 0;
        const gmShift = Math.max(Math.min(arch + gm[k]! * mm, limit), -crown);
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
      mirror: tooth.side === 'left',
      occlusal: { y: upper ? upperOcclusal : lowerOcclusal, width: toothWidth * 0.96, depth: occlusalRow * 0.96 },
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
function perioPaths(teeth: FrontTooth[]): Pick<FrontLayout, 'gingivalMargin' | 'probingDepth' | 'pockets' | 'jawPockets'> {
  const gm: string[] = [];
  const pd: string[] = [];
  const byJaw = { upper: [] as string[], lower: [] as string[] };
  for (const [name, jaw] of [['upper', teeth.slice(0, 16)], ['lower', teeth.slice(16)]] as const) {
    let run: FrontSite[] = [];
    const flush = (): void => {
      if (run.length) {
        gm.push(smoothOpen(run.map((s) => [s.x, s.gm])));
        for (const piece of probedStretches(run)) {
          pd.push(smoothOpen(piece.map((s) => [s.x, s.pd!])));
          for (const pocket of deepStretches(piece)) {
            const margin = pocket.map((s): [number, number] => [s.x, s.gm]);
            const depth = pocket.map((s): [number, number] => [s.x, s.pd!]).reverse();
            byJaw[name].push(`${smoothOpen(margin)} ${smoothOpen(depth, true)} Z`);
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
  const upper = byJaw.upper.join(' ');
  const lower = byJaw.lower.join(' ');
  return {
    gingivalMargin: gm.join(' '),
    probingDepth: pd.join(' '),
    pockets: [upper, lower].filter(Boolean).join(' '),
    jawPockets: { upper, lower },
  };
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

export interface ArchTooth {
  tooth: DentalToothDatum;
  x: number;
  y: number;
  /** Degrees: the tooth's mesiodistal axis follows the arch, its cheek side faces out. */
  angle: number;
  /** Draw the outline mirrored, so mesial faces the midline on both sides of both jaws. */
  mirror: boolean;
  width: number;
  depth: number;
  labelX: number;
  labelY: number;
}

/** One jaw seen from above: the gum horseshoe, and the palate or the tongue inside it. */
export interface ArchJaw {
  jaw: 'upper' | 'lower';
  /** The middle of the gum, drawn as a thick round-capped stroke `gumWidth` wide. */
  ridge: string;
  gumWidth: number;
  /** The palate (upper) or the floor of the mouth (lower), inside the gum. */
  inner: string;
  /** The tongue, lower jaw only. */
  tongue: string;
  /** Palate folds and its midline, or the tongue's midline groove. */
  marks: string;
  /** The small bump behind the upper central incisors. */
  papilla: { x: number; y: number; rx: number; ry: number } | null;
}

export interface ArchLayout {
  width: number;
  height: number;
  jaws: ArchJaw[];
  teeth: ArchTooth[];
}

/**
 * Average crown size in mm by FDI position 1…8: mesiodistal width (along the arch) and buccolingual
 * depth (across it), front teeth a little deeper because their thin biting edge is drawn smaller than
 * its box. The teeth sit side by side at these proportions, as on a real arch.
 */
const ARCH_MM: Record<'upper' | 'lower', { width: readonly number[]; depth: readonly number[] }> = {
  upper: { width: [0, 8.6, 6.6, 7.6, 7, 6.6, 10.2, 9, 8.6], depth: [0, 9.6, 8.6, 9.4, 9, 9, 11, 11, 10.4] },
  lower: { width: [0, 5.2, 5.8, 6.9, 7, 7.1, 11.2, 10.4, 10], depth: [0, 8.4, 8.6, 9, 7.8, 8.2, 10.6, 10.2, 9.8] },
};
/** The outlines leave a margin inside their box: scale up so neighbours touch. */
const ARCH_FILL = 1.24;
/** Depth of the horseshoe over its half-width. */
const ARCH_RATIO = 1.42;
const ARC_STEPS = 240;
/** The gum runs on past the last molar by this share of the half-width. */
const ARCH_TAIL = 0.07;
const LABEL_ROOM = 24;
const LABEL_GAP = 11;
const JAW_GAP = 16;

/** Speed of the half ellipse x = rx·sin φ, y = ∓ry·cos φ. */
const archSpeed = (rx: number, ry: number) => (phi: number) => Math.hypot(rx * Math.cos(phi), ry * Math.sin(phi));

const HALF_ARCH_UNIT = (() => {
  const table = arcTable(archSpeed(1, ARCH_RATIO), -Math.PI / 2, Math.PI / 2);
  return table[table.length - 1]!;
})();

/**
 * The occlusal view: two horseshoes as in the Figma top view, the upper arch at the top opening
 * down and the lower one under it opening up, incisors at the far ends; numbers outside the gum.
 */
export function layoutArch(model: DentalModel, width: number, height: number): ArchLayout {
  const W = Math.max(width, MIN_ARCH.width);
  const H = Math.max(height, MIN_ARCH.height);
  const cx = W / 2;

  // Everything scales with the horseshoe's half-width rx; find the largest that fits.
  const sumWidth = (jaw: 'upper' | 'lower') => 2 * ARCH_MM[jaw].width.reduce((a, b) => a + b, 0);
  const deepest = Math.max(...ARCH_MM.upper.depth, ...ARCH_MM.lower.depth);
  const gumPerRx = ((deepest * HALF_ARCH_UNIT) / sumWidth('upper')) * ARCH_FILL * 0.56;
  const rx = Math.max(
    Math.min(
      (W / 2 - LABEL_ROOM - 4) / (1 + gumPerRx),
      ((H - JAW_GAP) / 2 - LABEL_ROOM - 4) / (ARCH_RATIO + 2 * gumPerRx + ARCH_TAIL),
    ),
    30,
  );
  const ry = rx * ARCH_RATIO;
  const gum = rx * gumPerRx;
  const tail = rx * ARCH_TAIL;
  const jawHeight = LABEL_ROOM + gum + ry + tail + gum;
  const top = (H - 2 * jawHeight - JAW_GAP) / 2;

  const jaws: ArchJaw[] = [];
  const teeth: ArchTooth[] = [];
  for (const jaw of ['upper', 'lower'] as const) {
    // s: +1 when the arch opens downwards (upper), -1 when it opens upwards (lower)
    const s = jaw === 'upper' ? 1 : -1;
    const apex = jaw === 'upper' ? top + LABEL_ROOM + gum : H - top - LABEL_ROOM - gum;
    const cy = apex + s * ry;
    const point = (phi: number, ex = rx, ey = ry): [number, number] => [cx + ex * Math.sin(phi), cy - s * ey * Math.cos(phi)];
    const normal = (phi: number): [number, number] => {
      const nx = Math.sin(phi) / rx;
      const ny = (-s * Math.cos(phi)) / ry;
      const n = Math.hypot(nx, ny) || 1;
      return [nx / n, ny / n];
    };

    const list = model.teeth.filter((t) => t.jaw === jaw);
    const mm = ARCH_MM[jaw];
    const lengths = arcTable(archSpeed(rx, ry), -Math.PI / 2, Math.PI / 2);
    const total = lengths[lengths.length - 1]!;
    const scale = total / sumWidth(jaw);
    let before = 0;
    for (const tooth of list) {
      const w = mm.width[tooth.position] ?? 7;
      const at = (before + w / 2) * scale;
      before += w;
      const phi = invertArc(lengths, at, -Math.PI / 2, Math.PI / 2);
      const [px, py] = point(phi);
      const [nx, ny] = normal(phi);
      teeth.push({
        tooth,
        x: r1(px),
        y: r1(py),
        angle: r1((Math.atan2(nx, -ny) * 180) / Math.PI),
        mirror: jaw === 'lower' ? tooth.side === 'right' : tooth.side === 'left',
        width: r1(w * scale * ARCH_FILL),
        depth: r1((mm.depth[tooth.position] ?? 8) * scale * ARCH_FILL),
        labelX: r1(px + nx * (gum + LABEL_GAP)),
        labelY: r1(py + ny * (gum + LABEL_GAP)),
      });
    }

    const sweep = jaw === 'upper' ? 1 : 0;
    const back = cy;
    const horseshoe = (ex: number, ey: number) =>
      `M${r1(cx - ex)},${r1(back + s * tail)} L${r1(cx - ex)},${r1(back)} ` +
      `A${r1(ex)} ${r1(ey)} 0 0 ${sweep} ${r1(cx + ex)},${r1(back)} L${r1(cx + ex)},${r1(back + s * tail)}`;
    const ix = rx - gum * 0.5;
    const iy = ry - gum * 0.5;
    // the back edge bows out between the two ends of the gum, like the soft palate or the floor of the mouth
    const closeBack = (ex: number) => `Q${r1(cx)},${r1(back + s * (tail + ry * 0.16))} ${r1(cx - ex)},${r1(back + s * tail)} Z`;
    const inner = `${horseshoe(ix, iy)} ${closeBack(ix)}`;
    const innerApex = apex + s * gum;

    let tongue = '';
    let marks = '';
    let papilla: ArchJaw['papilla'] = null;
    if (jaw === 'upper') {
      // the midline raphe and three pairs of folds behind the front teeth
      const halfAt = (dy: number) => (ix - gum * 0.5) * Math.sqrt(Math.max(1 - (1 - dy / iy) ** 2, 0));
      const folds: string[] = [`M${r1(cx)},${r1(innerApex + ry * 0.09)} L${r1(cx)},${r1(back + tail * 0.4)}`];
      for (let k = 0; k < 3; k += 1) {
        const dy = gum * 0.5 + ry * (0.13 + 0.085 * k);
        const y = apex + dy;
        const len = halfAt(dy) * (0.62 - 0.06 * k);
        for (const side of [-1, 1]) {
          const x = (f: number) => r1(cx + side * (3 + len * f));
          folds.push(`M${x(0)},${r1(y)} C${x(0.3)},${r1(y - ry * 0.02)} ${x(0.6)},${r1(y + ry * 0.025)} ${x(1)},${r1(y + ry * 0.005)}`);
        }
      }
      marks = folds.join(' ');
      papilla = { x: r1(cx), y: r1(innerApex + ry * 0.045), rx: r1(rx * 0.07), ry: r1(ry * 0.035) };
    } else {
      const tx = ix - rx * 0.13;
      const ty = iy - ry * 0.09;
      tongue = `${horseshoe(tx, ty)} ${closeBack(tx)}`;
      marks = `M${r1(cx)},${r1(cy - s * ty * 0.78)} C${r1(cx + 1.5)},${r1(cy - s * ty * 0.4)} ${r1(cx - 1.5)},${r1(cy)} ${r1(cx)},${r1(back + s * tail * 0.6)}`;
    }

    jaws.push({ jaw, ridge: horseshoe(rx, ry), gumWidth: r1(gum * 2), inner, tongue, marks, papilla });
  }
  return { width: W, height: H, jaws, teeth };
}


/** Cumulative arc length of a curve with the given speed, from `from` to `to`, sampled. */
function arcTable(speed: (t: number) => number, from: number, to: number): number[] {
  const out = [0];
  const step = (to - from) / ARC_STEPS;
  for (let i = 1; i <= ARC_STEPS; i += 1) {
    out.push(out[i - 1]! + speed(from + step * (i - 0.5)) * Math.abs(step));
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
