import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import fixture from '../../../stories/fixtures/dot-strip.few.json';
import { dotStripInk, dotStripShades, normalizeDotStripData, type DotStripFusePayload } from '../lib/index.js';
import { renderDotStripChart, type DotStripHover } from '../render/draw.js';

const model = normalizeDotStripData(fixture as unknown as DotStripFusePayload);
const ink = dotStripInk('light');

function draw(width = 900, height = 480, onHover?: (h: DotStripHover) => void): HTMLElement {
  const container = document.createElement('div');
  renderDotStripChart(container, {
    model,
    width,
    height,
    theme: DEFAULT_THEME,
    shades: dotStripShades('default', 'light'),
    ink,
    onHover,
  });
  return container;
}

const cells = (c: HTMLElement) => [...c.querySelectorAll<SVGRectElement>('.ds-cells rect')];
/** What the summary line reads: the shown value of each stat. */
const summary = (c: HTMLElement) => [...c.querySelectorAll('.ds-summary .is-shown')].map((s) => s.textContent).join(' ');
const pinned = (c: HTMLElement) => {
  const chip = c.querySelector<HTMLElement>('.ds-chip')!;
  return chip.style.visibility === 'hidden' ? null : chip;
};

describe('renderDotStripChart', () => {
  it('draws a square per category per period, the key, and the latest period above', () => {
    const container = draw();
    expect(cells(container)).toHaveLength(6 * 24);
    expect(container.querySelectorAll('.ds-key-cell')).toHaveLength(8);
    const last = model.periods.at(-1)!;
    expect(summary(container)).toContain(last.label);
    expect(summary(container)).toContain(`${last.up.length} rising`);
    expect(container.querySelector('.ds-net text')!.textContent).toMatch(/^net /);
  });

  it('keeps the key down to 300px and leaves it out below', () => {
    expect(draw(320).querySelector('.ds-key')).not.toBeNull();
    expect(draw(280).querySelector('.ds-key')).toBeNull();
  });

  it('notes under the chip how many periods are shown once the oldest give way', () => {
    const big = normalizeDotStripData(
      Array.from({ length: 120 }, (_, i) => ({ period: `P${i}`, category: 'a', change: i % 2 ? 1 : -1 })),
    );
    const container = document.createElement('div');
    renderDotStripChart(container, {
      model: big,
      width: 300,
      height: 400,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
    });
    const lead = [...container.querySelector('.ds-lead')!.children].map((el) => el.className);
    expect(lead.slice(-2)).toEqual(['ds-chip', 'ds-note']);
    expect(container.querySelector('.ds-note')!.textContent).toMatch(/^showing last \d+ periods$/);
    expect(draw().querySelector('.ds-note')).toBeNull();
  });

  it('writes the summary where it is told and keeps the chip line, hidden, until a pin', () => {
    const host = document.createElement('div');
    const container = document.createElement('div');
    renderDotStripChart(container, {
      model,
      width: 900,
      height: 480,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
      summaryHost: host,
    });
    expect(container.querySelector('.ds-summary')).toBeNull();
    expect(host.querySelector('.is-shown')!.textContent).toBe(model.periods.at(-1)!.label);
    expect(pinned(container)).toBeNull();
    expect(container.querySelector('.ds-lead > .ds-chip')).not.toBeNull();
  });

  it('explains the missing periods and names a shortened category in the label tooltip', () => {
    const long = 'An unusually long product category name';
    const big = normalizeDotStripData(
      Array.from({ length: 120 }, (_, i) => [
        { period: `P${i}`, category: long, change: 1 },
        { period: `P${i}`, category: 'Mug', change: -1 },
      ]).flat(),
    );
    const onAxisLabelHover = vi.fn();
    const onAxisLabelLeave = vi.fn();
    const render = (pinned: string) => {
      const container = document.createElement('div');
      renderDotStripChart(container, {
        model: big,
        width: 300,
        height: 400,
        theme: DEFAULT_THEME,
        shades: dotStripShades('default', 'light'),
        ink,
        pinned,
        onAxisLabelHover,
        onAxisLabelLeave,
      });
      return container;
    };
    const container = render(long);
    container.querySelector('.ds-note')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onAxisLabelHover).toHaveBeenLastCalledWith(
      expect.stringMatching(/^The oldest \d+ of 120 periods don't fit at this width\.$/),
      expect.any(MouseEvent),
    );
    container.querySelector('.ds-note')!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(onAxisLabelLeave).toHaveBeenCalled();

    container.querySelector('.ds-chip-name')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onAxisLabelHover).toHaveBeenLastCalledWith(long, expect.any(MouseEvent));

    // a short name that fits shows no tooltip
    onAxisLabelHover.mockClear();
    const mug = render('Mug');
    mug.querySelector('.ds-chip-name')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onAxisLabelHover).not.toHaveBeenCalled();

    // once a narrow chart hides "rose in N of M", the tooltip carries it after the name
    const countEl = mug.querySelector<HTMLElement>('.ds-chip-note')!;
    document.body.append(mug);
    countEl.style.display = 'none';
    mug.querySelector('.ds-chip-name')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onAxisLabelHover).toHaveBeenLastCalledWith(`Mug — ${countEl.textContent}`, expect.any(MouseEvent));
    mug.remove();
  });

  it('starts with the pin it is given and reports pins and releases', () => {
    const onPin = vi.fn();
    const container = document.createElement('div');
    const category = model.categories[2]!;
    renderDotStripChart(container, {
      model,
      width: 900,
      height: 480,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
      pinned: category,
      onPin,
    });
    expect(pinned(container)!.textContent).toContain(category);
    expect(onPin).not.toHaveBeenCalled();
    pinned(container)!.querySelector<HTMLButtonElement>('.ds-chip-close')!.click();
    expect(onPin).toHaveBeenCalledWith(null, false, null);
    expect(pinned(container)).toBeNull();
  });

  it('rings the square that was clicked, moves the ring within its category, and releases from the ringed one', () => {
    const onPin = vi.fn();
    const container = document.createElement('div');
    renderDotStripChart(container, {
      model,
      width: 900,
      height: 480,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
      onPin,
    });
    const ring = () => [...container.querySelectorAll<SVGRectElement>('.ds-ring rect')];
    // the first square drawn: period 0's first rising one (or falling, if none rose)
    const first = cells(container)[0]!;
    expect(ring()).toHaveLength(0);

    first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ring()).toHaveLength(2);
    expect(ring()[1]!.getAttribute('stroke')).toBe(ink.strong);
    const x = Number(first.getAttribute('x'));
    expect(Number(ring()[1]!.getAttribute('x'))).toBeLessThan(x);
    const category = model.periods[0]!.up[0]?.category ?? model.periods[0]!.down[0]!.category;
    expect(onPin).toHaveBeenLastCalledWith(category, false, `${model.periods[0]!.key}|${category}`);

    // another square of the same category: the ring moves, the category stays pinned
    first.dispatchEvent(new MouseEvent('mouseenter'));
    const sibling = cells(container).filter((r) => r.getAttribute('fill') === ink.strong).find((r) => r !== first)!;
    first.dispatchEvent(new MouseEvent('mouseleave'));
    sibling.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(pinned(container)!.textContent).toContain(category);
    expect(Number(ring()[1]!.getAttribute('x'))).toBeLessThan(Number(sibling.getAttribute('x')));
    expect(Number(ring()[1]!.getAttribute('x'))).toBeGreaterThan(x);

    // the ringed square again releases everything
    sibling.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ring()).toHaveLength(0);
    expect(pinned(container)).toBeNull();
    expect(onPin).toHaveBeenLastCalledWith(null, false, null);
  });

  it('lets the ring step aside while its column is read, and keeps it while a square is hovered', () => {
    const container = document.createElement('div');
    renderDotStripChart(container, {
      model,
      width: 900,
      height: 480,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
    });
    const ring = container.querySelector('.ds-ring')!;
    const first = cells(container)[0]!;
    first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    first.dispatchEvent(new MouseEvent('mouseleave'));
    const columns = container.querySelectorAll('.ds-columns rect');

    columns[0]!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(ring.getAttribute('display')).toBe('none');
    // a square in the same column: the ring is back
    first.dispatchEvent(new MouseEvent('mouseenter'));
    expect(ring.getAttribute('display')).toBeNull();
    first.dispatchEvent(new MouseEvent('mouseleave'));
    expect(ring.getAttribute('display')).toBe('none');
    // another column, or off the plot
    columns[3]!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(ring.getAttribute('display')).toBeNull();
    container.querySelector('svg')!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(ring.getAttribute('display')).toBeNull();
  });

  it('keeps the ring through a redraw that passes the square back', () => {
    const container = document.createElement('div');
    const category = model.categories[1]!;
    const period = model.periods.find((p) => [...p.up, ...p.down, ...p.flat].some((c) => c.category === category))!;
    renderDotStripChart(container, {
      model,
      width: 900,
      height: 480,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
      pinned: category,
      pinnedSquare: `${period.key}|${category}`,
    });
    expect(container.querySelectorAll('.ds-ring rect')).toHaveLength(2);
  });

  it('marks a category in every column on hover and reports it', () => {
    const onHover = vi.fn();
    const container = draw(900, 480, onHover);
    const first = cells(container)[0]!;
    first.dispatchEvent(new MouseEvent('mouseenter'));
    const marked = cells(container).filter((r) => r.getAttribute('fill') === ink.strong);
    expect(marked).toHaveLength(24);
    expect(onHover).toHaveBeenCalledWith(expect.objectContaining({ period: model.periods[0] }));
    expect(summary(container)).toContain(model.periods[0]!.label);
    first.dispatchEvent(new MouseEvent('mouseleave'));
    expect(cells(container).filter((r) => r.getAttribute('fill') === ink.strong)).toHaveLength(0);
  });

  it('pins a category on click and releases it from the chip or empty space', () => {
    const container = draw();
    const first = cells(container)[0]!;
    first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    first.dispatchEvent(new MouseEvent('mouseleave'));
    expect(pinned(container)!.textContent).toMatch(/rose in \d+ of 24/);
    expect(cells(container).filter((r) => r.getAttribute('fill') === ink.strong)).toHaveLength(24);

    pinned(container)!.querySelector<HTMLButtonElement>('.ds-chip-close')!.click();
    expect(pinned(container)).toBeNull();

    first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    container.querySelector('svg')!.dispatchEvent(new MouseEvent('click'));
    expect(pinned(container)).toBeNull();
  });

  it('keeps every stat in its place while the hovered column changes', () => {
    const mixed = normalizeDotStripData(
      ['Q1', 'Q2', 'Q3'].flatMap((period, q) =>
        ['a', 'b', 'c'].map((category, i) => ({ period, category, change: q === 1 && i === 0 ? 0 : i - 1.5 })),
      ),
    );
    const container = document.createElement('div');
    renderDotStripChart(container, {
      model: mixed,
      width: 900,
      height: 480,
      theme: DEFAULT_THEME,
      shades: dotStripShades('default', 'light'),
      ink,
    });
    const slots = () => [...container.querySelectorAll('.ds-slot')];
    const shown = () => slots().map((slot) => slot.querySelector('.is-shown')!.textContent);
    const columns = container.querySelectorAll('.ds-columns rect');
    // every period's value sits in each slot, so the slot is as wide as the widest
    expect(slots().map((slot) => slot.children.length)).toEqual([3, 3, 3, 3, 3]);
    expect(shown().at(-1)).toBe('');
    columns[1]!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(shown()[0]).toBe('Q2');
    expect(shown().at(-1)).toBe('1 unchanged');
    expect(container.querySelectorAll('.ds-slot .is-shown')).toHaveLength(5);
  });

  it('labels the years along the top and the counts on the left', () => {
    const container = draw();
    const years = [...container.querySelectorAll('.ds-top-axis text')].map((t) => t.textContent);
    expect(years).toEqual(['2018', '2019']);
    expect(container.querySelector('.ds-left-axis')!.textContent).toContain('RISING');
  });

  it('draws nothing in a frame too small', () => {
    expect(draw(80, 60).querySelector('.dot-strip')).toBeNull();
  });
});
