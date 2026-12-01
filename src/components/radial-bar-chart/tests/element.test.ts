// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest';

import radialBarFixture from '../../../stories/fixtures/radial-bar.fusedash.json';
import { FD } from '../../../utils/fusedash-visual.js';

beforeAll(async () => {
  globalThis.ResizeObserver = class {
    observe(): void {}
    disconnect(): void {}
    unobserve(): void {}
  } as unknown as typeof ResizeObserver;
  await import('../element/ui9000-radial-bar-chart.js');
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 60));

describe('ui9000-radial-bar-chart', () => {
  it('lights the arc of the legend name that is pointed at', async () => {
    const el = document.createElement('ui9000-radial-bar-chart') as HTMLElement & {
      shadowRoot: ShadowRoot;
      updateComplete: Promise<unknown>;
    };
    el.style.width = '640px';
    el.style.height = '520px';
    el.setAttribute('data', JSON.stringify(radialBarFixture));
    document.body.append(el);
    await el.updateComplete;
    await flush();
    await el.updateComplete;

    const items = [...el.shadowRoot.querySelectorAll('.legend-item')];
    const arcs = [...el.shadowRoot.querySelectorAll<SVGPathElement>('.radial-bar')];
    expect(items).toHaveLength(arcs.length);

    // The legend runs the other way round from the rings.
    items[0]!.dispatchEvent(new MouseEvent('mouseenter'));
    const lit = arcs.filter((arc) => arc.getAttribute('opacity') === '1');
    expect(lit).toHaveLength(1);
    expect(lit[0]).toBe(arcs.at(-1));

    items[0]!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(arcs.every((arc) => arc.getAttribute('opacity') === String(FD.radialBarArcOpacity))).toBe(true);
    el.remove();
  });
});
