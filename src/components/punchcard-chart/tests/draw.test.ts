import { describe, expect, it } from 'vitest';

import { DEFAULT_THEME } from '../../../types/index.js';
import type { PunchcardModel } from '../lib/types.js';
import { renderPunchcardChart } from '../render/draw.js';

const model: PunchcardModel = {
  xDomain: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  yDomain: ['9'],
  cells: [1, 2, 4, 8, 16, 32, 64].map((value, i) => ({
    x: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
    y: '9',
    value,
  })),
};

function render(themeMode: 'light' | 'dark'): HTMLElement {
  const container = document.createElement('div');
  renderPunchcardChart(container, {
    model,
    width: 640,
    height: 480,
    theme: DEFAULT_THEME,
    themeMode,
    xLabel: 'Hour',
    yLabel: 'Weekday',
  });
  return container;
}

describe('renderPunchcardChart', () => {
  it('paints every label white on a dark theme', () => {
    const container = render('dark');
    const texts = [...container.querySelectorAll('text')];
    expect(texts.length).toBeGreaterThan(1);
    for (const text of texts) {
      expect(text.getAttribute('fill')).toBe('#ffffff');
    }
    const bubble = container.querySelector('.bubble-label');
    expect(bubble?.getAttribute('stroke')).toBe('#000');
  });

  it('keeps the bubble figure black on a light theme', () => {
    const container = render('light');
    const bubble = container.querySelector('.bubble-label');
    expect(bubble?.getAttribute('fill')).toBe('#000');
    expect(bubble?.getAttribute('stroke')).toBe('#fff');
  });
});
