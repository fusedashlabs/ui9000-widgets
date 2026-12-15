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

describe('linkChevrons', () => {
  it('bends each band toward the second end', () => {
    for (const [x1, x2] of [
      [0, 200],
      [200, 0],
    ]) {
      const shapes = chevrons(linkChevrons(x1, 50, x2, 50, 16));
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
      const points = chevrons(linkChevrons(0, 0, 300, 0, width)).flat();
      const across = points.map(([, y]) => Math.abs(y));
      expect(Math.max(...across)).toBeCloseTo(width / 2, 1);
      // Every corner is either on an edge or on the centre line.
      for (const y of across) expect([0, width / 2].some((edge) => Math.abs(y - edge) < 0.01)).toBe(true);
      // And within the link's length.
      for (const [x] of points) expect(x >= 0 && x <= 300).toBe(true);
    }
  });

  it('repeats them closely and evenly, centred on the link', () => {
    const shapes = chevrons(linkChevrons(0, 0, 200, 0, 16));
    const backs = shapes.map(([arm]) => arm[0]);
    const steps = backs.slice(1).map((back, index) => back - backs[index]);
    const { band, gap } = ACTIVE_LINK_CHEVRON;
    for (const step of steps) expect(step).toBeCloseTo(band + gap, 1);
    const front = Math.max(...shapes[shapes.length - 1].map(([x]) => x));
    expect(backs[0]).toBeCloseTo(200 - front, 1);
  });

  it('draws none on a link too short for one, of no length or no width', () => {
    expect(linkChevrons(0, 0, 4, 0, 20)).toBe('');
    expect(linkChevrons(5, 5, 5, 5, 20)).toBe('');
    expect(linkChevrons(0, 0, 100, 0, 0)).toBe('');
  });
});
