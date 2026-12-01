import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import bubbleFixture from '../../../stories/fixtures/bubble.fusedash.json';
import { normalizeBubbleData } from '../lib/normalize.js';
import { renderBubbleChart } from '../render/draw.js';

describe('renderBubbleChart', () => {
  it('writes the value in white with a black outline, on any bubble colour', () => {
    const container = document.createElement('div');
    renderBubbleChart(container, {
      model: normalizeBubbleData(bubbleFixture as never),
      width: 640,
      height: 360,
      theme: DEFAULT_THEME,
      themeMode: 'dark',
    });
    const labels = [...container.querySelectorAll('.bubble-label')];
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(label.getAttribute('fill')).toBe('#fff');
      expect(label.getAttribute('stroke')).toBe('#000');
    }
  });
});
