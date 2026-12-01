import { describe, expect, it, vi } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import fixture from '../../../stories/fixtures/chord-flow.default.json';
import { normalizeChordFlowData, type ChordFlowFusePayload } from '../lib/index.js';
import { renderChordFlowChart, type ChordFlowHover } from '../render/draw.js';

const model = normalizeChordFlowData(fixture as unknown as ChordFlowFusePayload);

function draw(width = 640, height = 360, onHover?: (h: ChordFlowHover) => void): HTMLElement {
  const container = document.createElement('div');
  renderChordFlowChart(container, {
    model,
    width,
    height,
    theme: DEFAULT_THEME,
    colorFor: (target) => (target.startsWith('Closed') ? '#4f46e5' : '#14b8a6'),
    onHover,
  });
  return container;
}

describe('renderChordFlowChart', () => {
  it('draws one ribbon per flow and one arc, leader and label per node', () => {
    const container = draw();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelectorAll('.ribbons path')).toHaveLength(9);
    expect(container.querySelectorAll('.node')).toHaveLength(9);
    expect(container.querySelectorAll('.node--source')).toHaveLength(7);
    expect(container.querySelectorAll('.leader')).toHaveLength(9);
  });

  it('colours a ribbon and the arc it ends on by the target', () => {
    const container = draw();
    const fills = new Set([...container.querySelectorAll('.ribbons path')].map((p) => p.getAttribute('fill')));
    expect(fills).toEqual(new Set(['#4f46e5', '#14b8a6']));
    const arcs = [...container.querySelectorAll('.node--target .arc')].map((a) => a.getAttribute('fill'));
    expect(arcs).toEqual(['#4f46e5', '#14b8a6']);
  });

  it('dims everything else while a ribbon is hovered, and says what it is', () => {
    const onHover = vi.fn();
    const container = draw(640, 360, onHover);
    const ribbons = [...container.querySelectorAll<SVGPathElement>('.ribbons path')];
    expect(ribbons.every((r) => r.getAttribute('fill-opacity') === '0.3')).toBe(true);

    ribbons[0]!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(ribbons[0]!.getAttribute('fill-opacity')).toBe('0.8');
    expect(ribbons[1]!.getAttribute('fill-opacity')).toBe('0.06');
    expect(onHover).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'ribbon', source: 'Rule evaluation', value: 4, share: '100%' }),
    );

    ribbons[0]!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(ribbons[1]!.getAttribute('fill-opacity')).toBe('0.3');
  });

  it('holds a node highlight on click and releases it on a second click', () => {
    const container = draw();
    const nodes = [...container.querySelectorAll<SVGGElement>('.node--target')];
    const ribbons = [...container.querySelectorAll<SVGPathElement>('.ribbons path')];
    nodes[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    // Only the two flows that end at "Waiting on a person" stay lit.
    expect(ribbons.filter((r) => r.getAttribute('fill-opacity') === '0.8')).toHaveLength(2);
    nodes[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ribbons.every((r) => r.getAttribute('fill-opacity') === '0.3')).toBe(true);
  });

  it('releases a held highlight on a click in empty space', () => {
    const container = draw();
    const ribbons = [...container.querySelectorAll<SVGPathElement>('.ribbons path')];
    ribbons[0]!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(ribbons[1]!.getAttribute('fill-opacity')).toBe('0.06');
    container.querySelector('svg')!.dispatchEvent(new MouseEvent('click'));
    expect(ribbons[1]!.getAttribute('fill-opacity')).toBe('0.3');
  });

  it('draws nothing in a frame too small for a disc', () => {
    expect(draw(120, 80).querySelector('svg')).toBeNull();
  });
});
