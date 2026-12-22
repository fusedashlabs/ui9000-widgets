import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import fixture from '../../../stories/fixtures/advanced-sankey.figma.json';
import { normalizeAdvancedSankeyData, type AdvancedSankeyGraphPayload } from '../lib/index.js';
import { renderAdvancedSankeyChart } from '../render/draw.js';

const model = normalizeAdvancedSankeyData(fixture as unknown as AdvancedSankeyGraphPayload);

function draw(width = 1000, height = 600): HTMLElement {
  const container = document.createElement('div');
  renderAdvancedSankeyChart(container, { model, width, height, theme: DEFAULT_THEME });
  return container;
}

describe('renderAdvancedSankeyChart', () => {
  it('draws one ribbon per link and one bar and caption per node', () => {
    const c = draw();
    expect(c.querySelectorAll('.links path')).toHaveLength(model.links.length);
    expect(c.querySelectorAll('.node rect')).toHaveLength(model.nodes.length);
    expect(c.querySelectorAll('.node .caption')).toHaveLength(model.nodes.length);
  });

  it('keeps each column on its own slot', () => {
    const c = draw(1000, 600);
    const slot = 1000 / model.columns.length;
    for (const node of model.nodes) {
      const rect = c.querySelector(`.node[data-id="${node.id}"] rect`)!;
      const x = Number(rect.getAttribute('x'));
      expect(x).toBeGreaterThanOrEqual(node.column * slot);
      expect(x).toBeLessThan((node.column + 1) * slot);
    }
  });

  it('draws nothing in a frame too small to read', () => {
    expect(draw(80, 40).querySelector('svg')).toBeNull();
  });

  it('highlights a node\'s flows on click', () => {
    const c = draw();
    const node = c.querySelector('.node') as SVGGElement;
    node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const dimmed = [...c.querySelectorAll('.links path')].filter((p) => p.getAttribute('opacity') === '0.25');
    expect(dimmed.length).toBeGreaterThan(0);
  });
});
