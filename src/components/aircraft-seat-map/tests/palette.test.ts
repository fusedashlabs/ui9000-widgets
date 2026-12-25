// @vitest-environment jsdom
import { lightTheme } from '@fuselab-creative/design-system';
import { afterEach, describe, expect, it } from 'vitest';

import { applyWidgetContext } from '../../../context/widget-context.js';
import { DARK_THEME, DEFAULT_THEME } from '../../../types/index.js';
import { SEQUENTIAL } from '../../../utils/chart-theme.js';
import type { Ui9000AircraftSeatMap } from '../index.js';
import '../index.js';
import { seatMapPalette } from '../render/index.js';

const { gray, indigo, yellow } = lightTheme.colors.ui;

afterEach(() => {
  document.body.replaceChildren();
});

describe('seatMapPalette', () => {
  it('uses only design system colours without a host scheme', () => {
    const system: string[] = [gray, indigo, yellow].flatMap((scale) => Object.values(scale));
    for (const [mode, theme] of [['light', DEFAULT_THEME], ['dark', DARK_THEME]] as const) {
      const { '--sm-floor': floor, ...rest } = seatMapPalette(mode, theme, 'default');
      expect(floor).toBe(theme.surface);
      for (const color of Object.values(rest)) expect(system).toContain(color);
    }
  });

  it('takes free seats from the page style, and from the host primary before that', () => {
    expect(seatMapPalette('light', DEFAULT_THEME, 'palette3')['--sm-available']).toBe(SEQUENTIAL.palette3[2]);
    const own = seatMapPalette('light', { ...DEFAULT_THEME, primary: '#0f766e' }, 'palette3');
    expect(own['--sm-galley']).toBe('#0f766e');
    expect(own['--sm-available']).toContain('#0f766e');
    expect(own['--sm-exit']).toBe(yellow['03']);
  });

  it('carries the grays between the host surface and text', () => {
    const own = seatMapPalette('dark', { ...DARK_THEME, surface: '#0b1f33', text: '#e0f2fe' }, 'default');
    expect(own['--sm-floor']).toBe('#0b1f33');
    expect(own['--sm-selected']).toBe('color-mix(in srgb, #e0f2fe 100%, #0b1f33)');
  });

  it('repaints when the host changes only its colours', async () => {
    const el = document.createElement('ui9000-aircraft-seat-map') as Ui9000AircraftSeatMap;
    el.setAttribute('data', '{}');
    document.body.append(el);
    await el.updateComplete;
    const galley = () => el.shadowRoot!.querySelector<HTMLElement>('.widget-shell')!.style.getPropertyValue('--sm-galley');
    expect(galley()).toBe(indigo['07']);
    // on the element itself: jsdom does not inherit custom properties
    applyWidgetContext(el, { theme: { primary: '#0f766e' } });
    await el.updateComplete;
    expect(galley()).toBe('#0f766e');
  });
});
