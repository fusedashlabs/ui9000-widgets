import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/dental-chart.figma.json';
import { normalizeDentalData } from '../lib/index.js';
import { MIN_FRONT, layoutArch, layoutFront } from '../render/layout.js';
import { occlusalPaths, toothPaths } from '../render/shapes.js';

const model = normalizeDentalData(fixture);

describe('layoutFront', () => {
  const layout = layoutFront(model, 1000, 560);
  const byId = (id: number) => layout.teeth.find((t) => t.tooth.id === id)!;

  it('puts 16 teeth per jaw on equal slots, left to right, inside the width', () => {
    const upper = layout.teeth.slice(0, 16);
    const xs = upper.map((t) => t.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(Math.min(...xs) - upper[0]!.slot / 2).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs) + upper[0]!.slot / 2).toBeLessThanOrEqual(1000);
    expect(layout.teeth[16]!.x).toBe(layout.teeth[0]!.x);
  });

  it('hangs the upper crowns down and stands the lower ones up, inside the height', () => {
    const upper = byId(16);
    const lower = byId(46);
    expect(upper.dir).toBe(1);
    expect(lower.dir).toBe(-1);
    expect(upper.cej - upper.root).toBeGreaterThanOrEqual(0);
    expect(lower.cej + lower.root).toBeLessThanOrEqual(560);
    expect(upper.labelY).toBeLessThan(lower.labelY);
    expect(upper.cej + upper.crown).toBeLessThan(upper.occlusal.y);
  });

  it('labels the seven tooth groups, the incisors across the middle four teeth', () => {
    expect(layout.groups.map((g) => g.label)).toEqual(['Molar', 'Premolar', 'Canine', 'Incisors', 'Canine', 'Premolar', 'Molar']);
    expect(layout.groups[3]!.x).toBeCloseTo(500, 0);
  });

  it('draws the margin towards the apex with recession and the probing depth beyond it', () => {
    const tooth = byId(13);
    const sites = tooth.sites!;
    expect(sites).toHaveLength(3);
    // upper jaw: the apex is up, so recession and depth both lower y
    for (const site of sites) {
      expect(site.gm).toBeLessThanOrEqual(tooth.cej);
      expect(site.pd!).toBeLessThan(site.gm);
    }
    const lower = byId(31).sites!;
    for (const site of lower) expect(site.pd!).toBeGreaterThan(site.gm);
  });

  it('mirrors the sites on the patient’s left so mesial faces the midline', () => {
    // 23 is [5, 6, 3] distal → mesial; on the left side the viewer reads it mesial first
    const right = byId(13).sites!;
    const left = byId(23).sites!;
    expect(right[0]!.x).toBeLessThan(right[2]!.x);
    const depth = (s: { gm: number; pd: number | null }) => s.gm - s.pd!;
    expect(depth(left[0]!)).toBeLessThan(depth(left[2]!));
  });

  it('fills a pocket only around sites probed at 4 mm or deeper', () => {
    expect(byId(16).sites!.map((s) => s.deep)).toEqual([false, true, true]);
    expect(byId(11).sites!.every((s) => !s.deep)).toBe(true);
    // 16, 13, 23, 46 and 31 have deep sites: one pocket each
    expect(layout.pockets.match(/Z/g)).toHaveLength(5);
    const shallow = layoutFront(normalizeDentalData([{ tooth: 11, probingDepth: 3 }]), 800, 400);
    expect(shallow.probingDepth).not.toBe('');
    expect(shallow.pockets).toBe('');
  });

  it('breaks the lines at a missing tooth and has no sites for it', () => {
    expect(byId(18).sites).toBeNull();
    expect(byId(48).sites).toBeNull();
    expect(layout.gingivalMargin.startsWith('M')).toBe(true);
    expect(layout.pockets).toContain('Z');
  });

  it('draws nothing for perio when no tooth has it', () => {
    const plain = layoutFront(normalizeDentalData([{ tooth: 11, status: 'Caries' }]), 800, 400);
    expect(plain.gingivalMargin).toBe('');
    expect(plain.probingDepth).toBe('');
    expect(plain.pockets).toBe('');
  });

  it('lays out at the minimum size when given less', () => {
    const small = layoutFront(model, 100, 80);
    expect(small.width).toBe(MIN_FRONT.width);
    expect(small.height).toBe(MIN_FRONT.height);
  });
});

describe('layoutArch', () => {
  const layout = layoutArch(model, 480, 640);

  it('puts the upper arch over the top half and the lower arch under it, incisors at the ends', () => {
    const upper = layout.teeth.slice(0, 16);
    const lower = layout.teeth.slice(16);
    expect(upper.every((t) => t.y < 320)).toBe(true);
    expect(lower.every((t) => t.y > 320)).toBe(true);
    const top = upper.reduce((a, b) => (b.y < a.y ? b : a));
    expect([11, 21]).toContain(top.tooth.id);
    const bottom = lower.reduce((a, b) => (b.y > a.y ? b : a));
    expect([31, 41]).toContain(bottom.tooth.id);
  });

  it('keeps the patient’s right on the viewer’s left and the numbers outside the teeth', () => {
    const t18 = layout.teeth.find((t) => t.tooth.id === 18)!;
    const t28 = layout.teeth.find((t) => t.tooth.id === 28)!;
    expect(t18.x).toBeLessThan(240);
    expect(t28.x).toBeGreaterThan(240);
    expect(t18.labelX).toBeLessThan(t18.x);
    expect(t28.labelX).toBeGreaterThan(t28.x);
  });

  it('makes molars bigger than incisors', () => {
    const size = (id: number) => layout.teeth.find((t) => t.tooth.id === id)!.width;
    expect(size(16)).toBeGreaterThan(size(11));
  });

  it('draws a gum horseshoe for each jaw, a palate above and a tongue below', () => {
    expect(layout.jaws.map((j) => j.jaw)).toEqual(['upper', 'lower']);
    const [upper, lower] = layout.jaws;
    for (const j of layout.jaws) {
      expect(j.ridge).toMatch(/^M.* A/);
      expect(j.inner).toMatch(/Z$/);
      expect(j.gumWidth).toBeGreaterThan(0);
    }
    expect(upper!.papilla).not.toBeNull();
    expect(upper!.tongue).toBe('');
    expect(lower!.tongue).toMatch(/Z$/);
    expect(lower!.papilla).toBeNull();
  });

  it('turns every tooth so its cheek side faces out and keeps the numbers off the gum', () => {
    const gum = layout.jaws[0]!.gumWidth;
    for (const t of layout.teeth) {
      expect(Math.hypot(t.labelX - t.x, t.labelY - t.y)).toBeGreaterThan(gum / 2);
    }
    const angle = (id: number) => layout.teeth.find((t) => t.tooth.id === id)!.angle;
    expect(Math.abs(angle(11))).toBeLessThan(20);
    expect(Math.abs(Math.abs(angle(41)) - 180)).toBeLessThan(20);
    const mirror = (id: number) => layout.teeth.find((t) => t.tooth.id === id)!.mirror;
    expect([mirror(16), mirror(26), mirror(36), mirror(46)]).toEqual([false, true, false, true]);
  });
});

describe('tooth shapes', () => {
  it('builds closed, finite outlines for every position of both jaws', () => {
    for (const jaw of ['upper', 'lower'] as const) {
      for (let position = 1; position <= 8; position += 1) {
        const paths = toothPaths(jaw, position, 40, 30, 50);
        expect(paths.crown).toMatch(/^M.*Z$/);
        expect(paths.root).toMatch(/^M.*Z$/);
        expect(paths.crown + paths.root).not.toContain('NaN');
      }
    }
    expect(toothPaths('upper', 6, 40, 30, 50).backRoot).toMatch(/^M.*Z$/);
    expect(toothPaths('lower', 6, 40, 30, 50).backRoot).toBe('');
  });

  it('maps the crown below the CEJ and the roots above it, within the tooth width', () => {
    const numbers = (d: string) => [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    const crown = numbers(toothPaths('upper', 1, 40, 30, 50).crown);
    const root = numbers(toothPaths('upper', 1, 40, 30, 50).root);
    const ys = (list: number[]) => list.filter((_, i) => i % 2 === 1);
    expect(Math.max(...ys(crown))).toBeLessThanOrEqual(31);
    expect(Math.min(...ys(root))).toBeGreaterThanOrEqual(-51);
    expect(Math.min(...ys(root))).toBeLessThan(-40);
  });

  it('gives molars pits and grooves on the biting surface and front teeth none', () => {
    expect(occlusalPaths(6, 40, 30).pits.length).toBeGreaterThan(0);
    expect(occlusalPaths(6, 40, 30).outline).toMatch(/^M.*Z$/);
    expect(occlusalPaths(1, 40, 30).pits).toHaveLength(0);
  });
});
