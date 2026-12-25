import { FD } from '../../../utils/fusedash-visual.js';
import { truncateString } from '../../../utils/truncate.js';
import { measureTextWidth, type MeasureText } from '../../matrix-chart/lib/heatmap-layout.js';
import { AXIS_TITLE_MAX } from './format.js';

/** Space between two titles on one row, in px. */
const TITLE_GAP = 8;
/** The active axis has a semibold title, and a click can make any axis the active one: the measure is for regular type. */
const SEMIBOLD_WIDTH = 1.06;

export interface AxisTitleLayout {
  /** With 2, every second title stands on a row of its own above the others; the last one stays on the lower row. */
  rows: 1 | 2;
  /** How many characters of each title fit. */
  lengths: number[];
}

/**
 * Room for the titles of vertical axes. Each starts at its axis, except the last: it ends at its own, so it shares the gap
 * before it with the title of the axis there. When those two do not fit in the gap, the titles take turns on two rows,
 * which doubles the room of each.
 *
 * `step` is the distance between two axes and `roomRight` what is free after the last one, in px.
 */
export function layoutAxisTitles(
  titles: string[],
  step: number,
  roomRight = 0,
  measure: MeasureText = measureTextWidth,
): AxisTitleLayout {
  const widthOf = (title: string, length: number): number =>
    measure(truncateString(title, length), FD.parallelTitleSizeActive) * SEMIBOLD_WIDTH;
  const widths = titles.map((title) => widthOf(title, AXIS_TITLE_MAX));
  const last = titles.length - 1;
  const rows = last > 0 && widths[last - 1] + TITLE_GAP + widths[last] > step ? 2 : 1;

  const room = step * rows - TITLE_GAP;
  const rooms = titles.map(() => room);
  // The title that shares a gap with the last one: what a short one leaves goes to the other.
  const before = last - rows;
  if (before >= 0) {
    rooms[before] = Math.max(room / 2, room - widths[last]);
    rooms[last] = Math.max(room / 2, room - widths[before]);
  }
  if (rows === 2) {
    // Nothing comes after this one on its row.
    rooms[last - 1] = step + roomRight;
    if (last === 1) rooms[last] = step;
  }

  const lengths = titles.map((title, i) => {
    let length = Math.min(title.length, AXIS_TITLE_MAX);
    while (length > 1 && widthOf(title, length) > rooms[i]) length -= 1;
    return length;
  });
  return { rows, lengths };
}
