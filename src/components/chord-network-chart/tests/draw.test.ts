import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import { normalizeChordNetworkData } from '../lib/index.js';
import { renderChordNetwork, type ChordNetworkHover } from '../render/draw.js';

const model = normalizeChordNetworkData([
  { source: 'Rule', target: 'Closed', value: 4, category: 'a' },
  { source: 'Identity', target: 'Closed', value: 2, category: 'a' },
  { source: 'Anomaly', target: 'Closed', value: 1, category: 'b' },
  { source: 'Anomaly', target: 'Waiting', value: 2, category: 'b' },
]);

function draw(width = 640, height = 480, onHover?: (h: ChordNetworkHover) => void): HTMLElement {
  const container = document.createElement('div');
  renderChordNetwork(container, {
    model,
    width,
    height,
    theme: DEFAULT_THEME,
    colorFor: (category) => (category === 'a' ? '#4f46e5' : '#14b8a6'),
    onHover,
  });
  return container;
}

describe('renderChordNetwork', () => {
  it('draws a line per connection, a bar and a hit area per node, and every name', () => {
    const container = draw();
    expect(container.querySelectorAll('.lines path')).toHaveLength(4);
    expect(container.querySelectorAll('.bars line')).toHaveLength(5);
    expect(container.querySelectorAll('.hits path')).toHaveLength(5);
    expect(container.querySelectorAll('.labels text')).toHaveLength(5);
  });

  it('colours a source’s bar and lines by its category, and leaves the targets grey', () => {
    const container = draw();
    const bars = [...container.querySelectorAll('.bars line')].map((l) => l.getAttribute('stroke'));
    expect(bars.filter((c) => c === '#4f46e5')).toHaveLength(2);
    expect(bars.filter((c) => c === '#14b8a6')).toHaveLength(1);
  });

  it('isolates a hovered node’s lines and reads it in the centre', () => {
    const onHover = vi.fn();
    const container = draw(640, 480, onHover);
    expect(container.querySelector('.centre')!.textContent).toContain('4 connections');

    const hit = [...container.querySelectorAll<SVGPathElement>('.hits path')].at(-1)!;
    hit.dispatchEvent(new MouseEvent('mouseenter'));
    expect(container.querySelectorAll('.focus path').length).toBeGreaterThan(0);
    expect(container.querySelector('.lines')!.getAttribute('opacity')).toBe('0.25');
    expect(onHover).toHaveBeenCalledWith(expect.objectContaining({ kind: 'node' }));

    hit.dispatchEvent(new MouseEvent('mouseleave'));
    expect(container.querySelectorAll('.focus path')).toHaveLength(0);
  });

  it('holds a click and releases it on a second click or on empty space', () => {
    const container = draw();
    const hit = container.querySelector<SVGPathElement>('.hits path')!;
    hit.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(container.querySelectorAll('.focus path').length).toBeGreaterThan(0);
    hit.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(container.querySelectorAll('.focus path')).toHaveLength(0);
    hit.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    container.querySelector('svg')!.dispatchEvent(new MouseEvent('click'));
    expect(container.querySelectorAll('.focus path')).toHaveLength(0);
  });

  it('names only the node in focus when the names do not fit', () => {
    const container = draw(200, 200);
    expect(container.querySelectorAll('.labels text')).toHaveLength(0);
    container.querySelector<SVGPathElement>('.hits path')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(container.querySelectorAll('.labels text')).toHaveLength(1);
  });

  it('draws nothing in a frame too small for a circle', () => {
    expect(draw(80, 80).querySelector('svg')).toBeNull();
  });
});
