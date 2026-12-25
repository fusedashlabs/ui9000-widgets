/** Font size of a value tag, and the box around its text. */
export const TAG_FONT = 10;
const TAG_HEIGHT = 14;
const TAG_PAD_X = 4;
/** Width of a figure at TAG_FONT; close enough to space tags without measuring text. */
const CHAR_WIDTH = 5.8;
/** Space between tags, and between a tag and its own mark. */
const TAG_GAP = 2;

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TagMark {
  key: string;
  text: string;
  /** Centre of the mark. */
  x: number;
  /** The mark's edge the tag sits off: a bar's end, a line marker's top. */
  y: number;
  /** Under the mark (negative bars) instead of over it. */
  below?: boolean;
  /** Up and to the side by this much, for a mark on top of something the tag would hide (a line through boxes). */
  aside?: number;
  /** What the mark itself covers, so no other mark's tag is put on it. */
  covers?: Box;
}

export interface PlacedTag extends Box {
  key: string;
  text: string;
}

const overlaps = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Places a tag by every mark it can, in the order given, and leaves out those that would cover a tag already placed or
 * another mark's point. Tags stay inside `frame`.
 */
export function placeValueTags(marks: TagMark[], frame: Box): PlacedTag[] {
  const placed: PlacedTag[] = [];
  const covered = marks.flatMap((m) => (m.covers ? [{ key: m.key, box: m.covers }] : []));
  for (const mark of marks) {
    const width = Math.ceil(mark.text.length * CHAR_WIDTH) + TAG_PAD_X * 2;
    if (width > frame.width) continue;
    const right = frame.x + frame.width;
    const wanted =
      mark.aside === undefined
        ? mark.x - width / 2
        : mark.x + mark.aside + width <= right
          ? mark.x + mark.aside
          : mark.x - mark.aside - width;
    // Whole pixels, so the figures are sharp and look the same before and after the entrance.
    const x = Math.round(Math.min(Math.max(wanted, frame.x), right - width));
    const over = Math.floor(mark.y - TAG_GAP - TAG_HEIGHT);
    const under = Math.ceil(mark.y + TAG_GAP);
    const y = mark.below ? under : over;
    if (y < frame.y || y + TAG_HEIGHT > frame.y + frame.height) continue;
    const box = { x, y, width, height: TAG_HEIGHT };
    const spaced = { x: x - TAG_GAP, y, width: width + TAG_GAP * 2, height: TAG_HEIGHT };
    if (placed.some((p) => overlaps(spaced, p))) continue;
    if (covered.some((c) => c.key !== mark.key && overlaps(box, c.box))) continue;
    placed.push({ key: mark.key, text: mark.text, ...box });
  }
  return placed;
}
