import { describe, expect, it } from 'vitest';

import { ACTIVE_LINK_CHEVRON } from '../lib/graph-constants.js';
import { linkChevrons } from '../lib/chevrons.js';

/** Each chevron as its six corners: back arm, bend, other back arm, then the front ones. */
function chevrons(d: string): Array<Array<[number, number]>> {
  return d
    .split('M')
    .filter(Boolean)
    .map((part) =>
      part
        .replace('Z', '')
        .split('L')
        .map((point) => point.trim().split(' ').map(Number) as [number, number]),
    );
}

/** The chevrons not cut off by an end of the line, from `start` to `end` along x. */
function whole(d: string, start: number, end: number): Array<Array<[number, number]>> {
  return chevrons(d).filter((shape) => shape.every(([x]) => x > start + 0.01 && x < end - 0.01));
}

describe('linkChevrons', () => {
  it('bends each band toward the second end', () => {
    for (const [x1, x2] of [
      [0, 200],
      [200, 0],
    ]) {
      const shapes = whole(linkChevrons(x1, 50, x2, 50, 16), 0, 200);
      expect(shapes.length).toBeGreaterThan(1);
      for (const [arm, bend, otherArm] of shapes) {
        expect(Math.sign(bend[0] - arm[0])).toBe(Math.sign(x2 - x1));
        expect(arm[0]).toBe(otherArm[0]);
        expect(bend[1]).toBe(50);
      }
    }
  });

  it('spans the line from edge to edge and no further, at any width', () => {
    for (const width of [1, 3.7, 8, 20]) {
      const d = linkChevrons(0, 0, 300, 0, width);
      const points = chevrons(d).flat();
      const across = points.map(([, y]) => Math.abs(y));
      expect(Math.max(...across)).toBeCloseTo(width / 2, 1);
      for (const y of across) expect(y).toBeLessThanOrEqual(width / 2 + 0.01);
      // Every corner of a whole chevron is either on an edge or on the centre line.
      for (const [, y] of whole(d, 0, 300).flat()) {
        expect([0, width / 2].some((edge) => Math.abs(Math.abs(y) - edge) < 0.01)).toBe(true);
      }
      // And within the link's length.
      for (const [x] of points) expect(x >= 0 && x <= 300).toBe(true);
    }
  });

  it('repeats them closely and evenly', () => {
    const shapes = whole(linkChevrons(0, 0, 200, 0, 16), 0, 200);
    const backs = shapes.map(([arm]) => arm[0]);
    const steps = backs.slice(1).map((back, index) => back - backs[index]);
    const { band, gap } = ACTIVE_LINK_CHEVRON;
    for (const step of steps) expect(step).toBeCloseTo(band + gap, 1);
  });

  it('holds the pattern still at the anchored end while the other end moves', () => {
    const backs = (d: string, start: number, end: number): number[] =>
      whole(d, start, end).map(([arm]) => arm[0]);
    // Anchored at the start, (0, 0): the bands keep their places as the end moves out.
    const short = backs(linkChevrons(0, 0, 150, 0, 16), 0, 150);
    const long = backs(linkChevrons(0, 0, 163, 0, 16), 0, 163);
    expect(short.length).toBeGreaterThan(5);
    expect(long.slice(0, short.length)).toEqual(short);
    // Anchored at the end, (300, 0): the start moves, the bands stay.
    const near = backs(linkChevrons(150, 0, 300, 0, 16, 'end'), 150, 300);
    const far = backs(linkChevrons(137, 0, 300, 0, 16, 'end'), 137, 300);
    expect(far.slice(-near.length)).toEqual(near);
  });

  it('cuts the bands off at the ends of the line instead of leaving a gap', () => {
    const points = chevrons(linkChevrons(0, 0, 163, 0, 16)).flat();
    const xs = points.map(([x]) => x);
    expect(Math.max(...xs)).toBeCloseTo(163, 1);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
  });

  it('draws none on a link too short for one, of no length or no width', () => {
    expect(linkChevrons(0, 0, 4, 0, 20)).toBe('');
    expect(linkChevrons(5, 5, 5, 5, 20)).toBe('');
    expect(linkChevrons(0, 0, 100, 0, 0)).toBe('');
  });
});
