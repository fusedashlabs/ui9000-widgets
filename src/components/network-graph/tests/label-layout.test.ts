import { describe, expect, it } from 'vitest';

import {
  FOOTPRINT_PADDING,
  NODE_HALO_WIDTH,
  NODE_LABEL_FONT_SIZE,
  NODE_LABEL_GAP,
  NODE_LABEL_LINE_HEIGHT,
  NODE_LABEL_SIZES,
} from '../lib/graph-constants.js';

import {
  getNodeArea,
  getNodeFootprint,
  getNodeLabelLayout,
} from '../lib/label-layout.js';

// Half the font size per character keeps the expectations readable.
const measure = (text: string, fontSize: number) =>
  (text.length * fontSize) / 2;
const { mid, small } = NODE_LABEL_SIZES;
const midLine = Math.round((mid * NODE_LABEL_LINE_HEIGHT) / NODE_LABEL_FONT_SIZE);

describe("getNodeLabelLayout", () => {
  // Radius 12: a mid size node, named in the mid type.
  it("wraps a long name on two lines", () => {
    const layout = getNodeLabelLayout(
      "Conservative Judges - Support and Oppose together",
      12,
      measure
    );
    expect(layout.lines).toHaveLength(2);
    expect(layout.fontSize).toBe(mid);
    expect(layout.lineHeight).toBe(midLine);
  });
});

describe("getNodeFootprint", () => {
  it("is as wide as a circle wider than its name", () => {
    const footprint = getNodeFootprint("Tax", 48, measure);
    expect(footprint.halfWidth).toBe(48 + NODE_HALO_WIDTH + FOOTPRINT_PADDING);
    expect(footprint.top).toBe(48 + NODE_HALO_WIDTH + FOOTPRINT_PADDING);
  });

  it("is as wide as a name wider than its circle", () => {
    // Small type on a small ring node: 20 characters, each half the size wide.
    const footprint = getNodeFootprint("Bachmann - Oppose ab", 7, measure);
    expect(footprint.halfWidth).toBe((20 * small) / 4 + FOOTPRINT_PADDING);
  });

  it("makes room for the value under the name", () => {
    const footprint = getNodeFootprint("Tax", 12, measure, "1,940.1");
    // Name line and value line, in the mid type.
    expect(footprint.bottom).toBe(12 + NODE_LABEL_GAP + 2 * midLine + FOOTPRINT_PADDING);
  });

  it("reaches down to the last line of the name", () => {
    const footprint = getNodeFootprint(
      "Conservative Judges - Support and Oppose together",
      12,
      measure
    );
    expect(footprint.bottom).toBe(
      12 + NODE_LABEL_GAP + 2 * midLine + FOOTPRINT_PADDING
    );
  });
});

describe("getNodeArea", () => {
  it("takes the larger of the circle and the footprint", () => {
    const footprint = { halfWidth: 100, top: 10, bottom: 40 };
    expect(getNodeArea(10, footprint)).toBe(10000);
    expect(getNodeArea(100, footprint)).toBeCloseTo(Math.PI * 10000);
  });
});
