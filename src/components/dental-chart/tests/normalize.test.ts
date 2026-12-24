import { describe, expect, it } from 'vitest';

import fixture from '../../../stories/fixtures/dental-chart.figma.json';
import {
  detectNumbering,
  fdiToPalmer,
  fdiToUniversal,
  normalizeDentalData,
  palmerToFdi,
  parseTooth,
  readRestoration,
  readSites,
  toothName,
  universalToFdi,
} from '../lib/index.js';

const tooth = (model: ReturnType<typeof normalizeDentalData>, id: number) => model.teeth.find((t) => t.id === id)!;

describe('tooth numbering', () => {
  it('converts FDI and Universal both ways for every permanent tooth', () => {
    const fdi = [11, 12, 13, 14, 15, 16, 17, 18, 21, 28, 31, 38, 41, 48];
    for (const id of fdi) expect(universalToFdi(fdiToUniversal(id))).toBe(id);
    expect(fdiToUniversal(18)).toBe(1);
    expect(fdiToUniversal(11)).toBe(8);
    expect(fdiToUniversal(21)).toBe(9);
    expect(fdiToUniversal(28)).toBe(16);
    expect(fdiToUniversal(38)).toBe(17);
    expect(fdiToUniversal(31)).toBe(24);
    expect(fdiToUniversal(41)).toBe(25);
    expect(fdiToUniversal(48)).toBe(32);
    expect(universalToFdi(0)).toBeNull();
    expect(universalToFdi(33)).toBeNull();
  });

  it('reads Palmer either way round and writes it quadrant first', () => {
    expect(palmerToFdi('UR6')).toBe(16);
    expect(palmerToFdi('6 LL')).toBe(36);
    expect(palmerToFdi('lr1')).toBe(41);
    expect(palmerToFdi('UX6')).toBeNull();
    expect(fdiToPalmer(27)).toBe('UL7');
  });

  it('parses a tooth in the given numbering and rejects what names no permanent tooth', () => {
    expect(parseTooth('16', 'fdi')).toBe(16);
    expect(parseTooth(19, 'fdi')).toBeNull();
    expect(parseTooth(51, 'fdi')).toBeNull();
    expect(parseTooth(3, 'universal')).toBe(16);
    expect(parseTooth('UR3', 'fdi')).toBe(13);
    expect(parseTooth('', 'fdi')).toBeNull();
  });

  it('detects the numbering from the values', () => {
    expect(detectNumbering([11, 16, 36, 48])).toBe('fdi');
    expect(detectNumbering([1, 3, 14, 32])).toBe('universal');
    expect(detectNumbering(['UR6', 'LL1'])).toBe('palmer');
    expect(detectNumbering([])).toBe('fdi');
  });

  it('names teeth by quadrant and position', () => {
    expect(toothName(16)).toBe('Upper right first molar');
    expect(toothName(33)).toBe('Lower left canine');
  });
});

describe('normalizeDentalData', () => {
  it('always lays out the 32 teeth, upper then lower, from the viewer’s left', () => {
    const model = normalizeDentalData(fixture);
    expect(model.teeth).toHaveLength(32);
    expect(model.teeth.slice(0, 3).map((t) => t.id)).toEqual([18, 17, 16]);
    expect(model.teeth[15]!.id).toBe(28);
    expect(model.teeth[16]!.id).toBe(48);
    expect(model.teeth[31]!.id).toBe(38);
    expect(model.empty).toBe(false);
    expect(model.hasPerio).toBe(true);
  });

  it('reads the Figma fixture: statuses with their colours, restorations, gaps and perio', () => {
    const model = normalizeDentalData(fixture);
    expect(model.statuses.map((s) => s.label)).toEqual(['Caries', 'Needs treatment']);
    expect(tooth(model, 17).status?.color).toBe('#F2557F');
    expect(tooth(model, 26).restoration).toBe('ceramic-crown');
    expect(tooth(model, 46).restoration).toBe('metal-crown');
    expect(tooth(model, 36).restoration).toBe('implant');
    expect(tooth(model, 18).missing).toBe(true);
    expect(tooth(model, 16).probingDepth).toEqual([3, 5, 6]);
    expect(tooth(model, 13).gingivalMargin).toEqual([1, 2, 1]);
    expect(tooth(model, 16).note).toContain('Bleeding');
  });

  it('takes a plain list in Universal numbers and writes labels in that numbering', () => {
    const model = normalizeDentalData([{ tooth: 3, status: 'Caries' }, { tooth: 30, restoration: 'gold crown' }]);
    expect(model.numbering).toBe('universal');
    expect(tooth(model, 16).status?.label).toBe('Caries');
    expect(tooth(model, 16).label).toBe('3');
    expect(tooth(model, 46).restoration).toBe('metal-crown');
    expect(model.hasPerio).toBe(false);
  });

  it('reads FuseDash rows keyed by the first arrangeBy column, with column aliases', () => {
    const model = normalizeDentalData({
      arrangeBy: ['tooth_number'],
      data: [
        { tooth_number: 16, pd: '3,5,6', gm: '0 1 1', Condition: 'bleeding' },
        { tooth_number: 15, PD: 2, absent: 'yes' },
      ],
    });
    expect(tooth(model, 16).probingDepth).toEqual([3, 5, 6]);
    expect(tooth(model, 16).gingivalMargin).toEqual([0, 1, 1]);
    expect(tooth(model, 16).status?.label).toBe('Bleeding');
    expect(tooth(model, 15).missing).toBe(true);
    expect(tooth(model, 15).probingDepth).toEqual([2, 2, 2]);
  });

  it('lets the override win over the declared numbering and relabels the teeth', () => {
    const model = normalizeDentalData(fixture, 'palmer');
    expect(model.numbering).toBe('palmer');
    // the fixture's FDI numbers are not Palmer, so nothing is read
    expect(model.empty).toBe(true);
    const universal = normalizeDentalData({ numbering: 'fdi', teeth: [{ tooth: 16 }] }, 'universal');
    // Universal 16 is the upper left third molar
    expect(universal.teeth.find((t) => t.recorded)?.id).toBe(28);
    expect(universal.teeth.find((t) => t.id === 28)?.label).toBe('16');
  });

  it('keeps healthy teeth without a status and gives unknown statuses palette colours in order', () => {
    const model = normalizeDentalData({
      teeth: [
        { tooth: 11, status: 'healthy' },
        { tooth: 12, status: 'Fracture' },
        { tooth: 13, status: 'fracture' },
        { tooth: 14, status: 'Abscess' },
      ],
    });
    expect(tooth(model, 11).status).toBeNull();
    expect(tooth(model, 12).status).toBe(tooth(model, 13).status);
    expect(model.statuses.map((s) => s.label)).toEqual(['Fracture', 'Abscess']);
    expect(model.statuses[0]!.color).not.toBe(model.statuses[1]!.color);
  });

  it('keeps an implant drawn even when the record also says missing', () => {
    const model = normalizeDentalData([{ tooth: 36, missing: true, restoration: 'implant' }]);
    expect(tooth(model, 36).missing).toBe(false);
    expect(tooth(model, 36).restoration).toBe('implant');
  });

  it('is empty when no tooth can be read', () => {
    expect(normalizeDentalData(null).empty).toBe(true);
    expect(normalizeDentalData({ teeth: [{ tooth: 99 }, { tooth: 'x' }] }).empty).toBe(true);
    expect(normalizeDentalData('nonsense').teeth).toHaveLength(32);
  });
});

describe('field readers', () => {
  it('reads sites from one value, three values or text', () => {
    expect(readSites(3)).toEqual([3, 3, 3]);
    expect(readSites([1, 2, 3])).toEqual([1, 2, 3]);
    expect(readSites('1/2/3')).toEqual([1, 2, 3]);
    expect(readSites([1, 2])).toBeNull();
    expect(readSites(null)).toBeNull();
    expect(readSites('')).toBeNull();
  });

  it('maps restoration words to the four kinds', () => {
    expect(readRestoration('Zirconia crown')).toBe('ceramic-crown');
    expect(readRestoration('PFM')).toBe('metal-crown');
    expect(readRestoration('implant fixture')).toBe('implant');
    expect(readRestoration('sealant')).toBe('none');
    expect(readRestoration(undefined)).toBe('none');
  });
});
