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

  it('leaves the key out when the frame is narrow', () => {
    expect(draw(400).querySelector('.ds-key')).toBeNull();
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
    expect(onPin).toHaveBeenCalledWith(null, false);
    expect(pinned(container)).toBeNull();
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
