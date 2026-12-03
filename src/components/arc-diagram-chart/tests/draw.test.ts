import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { motionProgressOf } from '../../../motion/tag.js';
import { DEFAULT_THEME } from '../../../types/index.js';
import { layoutArcDiagram, normalizeArcDiagramData } from '../lib/index.js';
import { renderArcDiagram, type ArcDiagramHover, type ArcDiagramReadout } from '../render/draw.js';

type Stroke = { alpha: number; color: string; width: number; blend: string };

/**
 * jsdom has no canvas: a context that records the arcs each canvas holds, one record per arc. Copying one canvas into another (the cached
 * layers) carries its arcs over, so `strokes` always reads what the visible canvas shows.
 */
let strokes: Stroke[] = [];
let paints = 0;
const held = new WeakMap<HTMLCanvasElement, Stroke[]>();
const original = HTMLCanvasElement.prototype.getContext;
function fakeContext(canvas: HTMLCanvasElement) {
  const own = (): Stroke[] => held.get(canvas) ?? [];
  const visible = (): boolean => canvas.isConnected || canvas.classList.contains('arc-canvas');
  // arcs go in batches, one path per colour, strength and width: each arc in a stroked path is one record
  let pending = 0;
  const ctx = {
    globalAlpha: 1,
    strokeStyle: '',
    lineWidth: 1,
    globalCompositeOperation: 'source-over',
    lineCap: 'butt',
    setTransform() {},
    clearRect() {
      held.set(canvas, []);
      if (visible()) strokes = held.get(canvas)!;
    },
    drawImage(source: HTMLCanvasElement) {
      own().push(...(held.get(source) ?? []));
    },
    beginPath() {
      pending = 0;
    },
    moveTo() {},
    arc() {
      pending += 1;
    },
    stroke() {
      paints += pending;
      for (let k = 0; k < pending; k += 1) {
        own().push({
          alpha: ctx.globalAlpha,
          color: String(ctx.strokeStyle),
          width: ctx.lineWidth,
          blend: ctx.globalCompositeOperation,
        });
      }
    },
  };
  return ctx;
}
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    return fakeContext(this);
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = original;
});

const model = normalizeArcDiagramData([
  { source: 'app', target: 'store', sourceGroup: 'UI', targetGroup: 'State' },
  { source: 'app', target: 'db', sourceGroup: 'UI', targetGroup: 'Data' },
  { source: 'store', target: 'db', sourceGroup: 'State', targetGroup: 'Data' },
  { source: 'db', target: 'app', sourceGroup: 'Data', targetGroup: 'UI' },
  { source: 'cache', target: 'db', sourceGroup: 'State', targetGroup: 'Data' },
]);
const COLORS: Record<string, string> = {
  UI: '#4f46e5',
  State: '#14b8a6',
  Data: '#f59e0b',
};
const WARN = '#b35f00';

function draw(
  options: {
    width?: number;
    height?: number;
    view?: 'horizontal' | 'vertical';
    minSpan?: number;
    themeMode?: 'light' | 'dark';
    onHover?: (h: ArcDiagramHover) => void;
    onFocus?: (r: ArcDiagramReadout | null) => void;
  } = {},
): HTMLElement {
  const container = document.createElement('div');
  renderArcDiagram(container, {
    model,
    width: options.width ?? 640,
    height: options.height ?? 400,
    view: options.view,
    minSpan: options.minSpan,
    theme: DEFAULT_THEME,
    themeMode: options.themeMode,
    colorFor: (group) => COLORS[group] ?? '#999',
    warnColor: WARN,
    onHover: options.onHover,
    onFocus: options.onFocus,
  });
  return container;
}

describe('renderArcDiagram', () => {
  it('paints every arc on the canvas and draws a bar per node and a name per group', () => {
    const container = draw();
    expect(container.querySelector('canvas')).not.toBeNull();
    expect(strokes).toHaveLength(5);
    expect(container.querySelectorAll('.arc-bar')).toHaveLength(4);
    expect([...container.querySelectorAll('.arc-group text')].map((t) => t.textContent)).toEqual([
      'UI',
      'State',
      'Data',
    ]);
  });

  it('colours an arc by its source group, and an arc back up the order in the warning colour', () => {
    draw();
    expect(strokes.filter((s) => s.color === WARN)).toHaveLength(1);
    expect(strokes.filter((s) => s.color === COLORS.UI)).toHaveLength(2);
  });

  it('draws the arcs in from the left, each growing from its own left end, on the engine’s clock', () => {
    const container = draw();
    const paint = motionProgressOf(container.querySelector('canvas')!)!;
    expect(paint).toBeTypeOf('function');
    paint(0);
    expect(strokes).toHaveLength(0);
    // a quarter in: only arcs that start at the left end of the line have begun
    paint(0.25);
    expect(strokes.length).toBeGreaterThan(0);
    expect(strokes.length).toBeLessThan(5);
    paint(1);
    expect(strokes).toHaveLength(5);
  });

  it('reads the total and the upward count in the headline', () => {
    const container = draw();
    expect(container.querySelector('.arc-headline strong')!.textContent).toBe('5');
    expect(container.querySelector('.arc-up')!.textContent).toContain('1 point up the stack');
  });

  it('hides the arcs that skip fewer nodes than the span filter, in the canvas and the total', () => {
    const container = draw({ minSpan: 3 });
    expect(strokes).toHaveLength(2);
    expect(container.querySelector('.arc-headline strong')!.textContent).toBe('2');
  });

  it('lights a hovered node’s links and dims the rest, and reads it out', () => {
    const onHover = vi.fn();
    const onFocus = vi.fn();
    const container = draw({ onHover, onFocus });
    const nodes = container.querySelectorAll<SVGGElement>('.arc-node');
    // cache (index 2) has one link
    nodes[2]!.dispatchEvent(new MouseEvent('mouseenter'));
    const strong = strokes.filter((s) => s.alpha > 0.4);
    expect(strong).toHaveLength(1);
    expect(onHover).toHaveBeenCalledWith(expect.objectContaining({ kind: 'node' }));
    expect(onFocus).toHaveBeenLastCalledWith(expect.arrayContaining([{ text: 'cache', strong: true }]));
    const opacities = [...container.querySelectorAll('.arc-bar')].map((b) => b.getAttribute('opacity'));
    expect(opacities.filter((o) => o === '0.2')).toHaveLength(2);

    nodes[2]!.dispatchEvent(new MouseEvent('mouseleave'));
    expect(onFocus).toHaveBeenLastCalledWith(null);
  });

  it('on a dark card adds the arcs up as light, but paints the ones in focus over the rest', () => {
    const container = draw({ themeMode: 'dark' });
    expect(new Set(strokes.map((s) => s.blend))).toEqual(new Set(['lighter']));
    container.querySelectorAll<SVGGElement>('.arc-node')[2]!.dispatchEvent(new MouseEvent('mouseenter'));
    const lit = strokes.filter((s) => s.blend === 'source-over');
    expect(lit).toHaveLength(1);
    expect(lit[0]!.alpha).toBeGreaterThanOrEqual(0.8);
    expect(Math.max(...strokes.filter((s) => s.blend === 'lighter').map((s) => s.alpha))).toBeLessThan(
      lit[0]!.alpha / 4,
    );
  });

  it('paints the arcs at rest and dimmed once, then strokes only the arcs in focus on each hover', () => {
    const container = draw();
    const nodes = container.querySelectorAll<SVGGElement>('.arc-node');
    nodes[2]!.dispatchEvent(new MouseEvent('mouseenter'));
    nodes[2]!.dispatchEvent(new MouseEvent('mouseleave'));
    paints = 0;
    // app (index 0) has three links, cache (index 2) one
    nodes[0]!.dispatchEvent(new MouseEvent('mouseenter'));
    nodes[0]!.dispatchEvent(new MouseEvent('mouseleave'));
    nodes[2]!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(paints).toBe(4);
    // what shows is still every arc: the dimmed ones under the one in focus
    expect(strokes).toHaveLength(6);
    expect(strokes.filter((s) => s.alpha > 0.4)).toHaveLength(1);
  });

  it('moves the focus straight from bar to bar, without a pass through nothing in focus', () => {
    const onLeave = vi.fn();
    const onFocus = vi.fn();
    const container = document.createElement('div');
    renderArcDiagram(container, {
      model,
      width: 640,
      height: 400,
      theme: DEFAULT_THEME,
      colorFor: (group) => COLORS[group] ?? '#999',
      warnColor: WARN,
      onLeave,
      onFocus,
    });
    const nodes = container.querySelectorAll<SVGGElement>('.arc-node');
    nodes[0]!.dispatchEvent(new MouseEvent('mouseenter'));
    onFocus.mockClear();
    nodes[0]!.dispatchEvent(
      new MouseEvent('mouseleave', {
        relatedTarget: nodes[1]!.querySelector('.arc-bar'),
      }),
    );
    nodes[1]!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onLeave).not.toHaveBeenCalled();
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenLastCalledWith(expect.arrayContaining([{ text: 'store', strong: true }]));
  });

  it('strokes the arcs in batches, the ones back up the order last, never past full strength', () => {
    let calls = 0;
    const container = document.createElement('div');
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
      const ctx = fakeContext(this);
      const stroke = ctx.stroke;
      ctx.stroke = () => {
        calls += 1;
        stroke();
      };
      return ctx;
    } as unknown as typeof HTMLCanvasElement.prototype.getContext);
    renderArcDiagram(container, {
      model,
      width: 640,
      height: 400,
      minSpan: 3,
      theme: DEFAULT_THEME,
      colorFor: (group) => COLORS[group] ?? '#999',
      warnColor: WARN,
    });
    spy.mockRestore();
    // two arcs skip three nodes: app → db (UI) and db → app (back up); one stroke each, the upward one last
    expect(calls).toBe(2);
    expect(strokes.map((s) => s.color)).toEqual([COLORS.UI, WARN]);
    expect(Math.max(...strokes.map((s) => s.alpha))).toBeLessThanOrEqual(1);
  });

  it('keeps a held bar through a redraw, and hands a click back to hold', () => {
    const onHold = vi.fn();
    const container = document.createElement('div');
    const options = {
      model,
      width: 640,
      height: 400,
      theme: DEFAULT_THEME,
      colorFor: (group: string) => COLORS[group] ?? '#999',
      warnColor: WARN,
      onHold,
    };
    renderArcDiagram(container, options);
    container.querySelectorAll<SVGGElement>('.arc-node')[2]!.dispatchEvent(new MouseEvent('click'));
    expect(onHold).toHaveBeenLastCalledWith({ kind: 'node', index: 2 });
    const onFocus = vi.fn();
    renderArcDiagram(container, { ...options, held: { kind: 'node', index: 2 }, onFocus });
    expect(onFocus).toHaveBeenLastCalledWith(expect.arrayContaining([{ text: 'cache', strong: true }]));
    expect(strokes.filter((s) => s.alpha > 0.4)).toHaveLength(1);
    // a held arc the span filter hides is let go
    renderArcDiagram(container, { ...options, held: { kind: 'link', index: 0 }, minSpan: 3, onFocus });
    expect(onFocus).toHaveBeenLastCalledWith(null);
  });

  it('finds the arc under the pointer and draws it crisp over the canvas', () => {
    const onHover = vi.fn();
    const container = draw({ onHover });
    const layout = layoutArcDiagram(model, 640, 400, 'horizontal')!;
    // app (0) → db (3): the biggest arc; its top
    const [a, , , d] = layout.positions;
    const hits = container.querySelector('.arc-hits')!;
    hits.dispatchEvent(
      new MouseEvent('mousemove', {
        clientX: (a! + d!) / 2,
        clientY: layout.axis - (d! - a!) / 2,
      }),
    );
    expect(onHover).toHaveBeenCalledWith(expect.objectContaining({ kind: 'link' }));
    const hover = onHover.mock.calls.at(-1)![0] as Extract<ArcDiagramHover, { kind: 'link' }>;
    expect(hover.link.span).toBe(3);
    expect(container.querySelectorAll('.arc-focus path')).toHaveLength(2);
  });

  it('holds a click on a group and shows where its links go; a click on empty space releases it', () => {
    const container = draw();
    const group = container.querySelector<SVGGElement>('.arc-group')!;
    group.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    group.dispatchEvent(new MouseEvent('mouseleave'));
    const rows = [...container.querySelectorAll('.arc-table-row')].map((r) => r.textContent);
    expect(rows).toEqual(['State1', 'Data1']);
    container.querySelector('svg')!.dispatchEvent(new MouseEvent('click'));
    expect(container.querySelectorAll('.arc-table-row')).toHaveLength(0);
  });

  it('turns upright in the vertical view, with the node names beside the bars', () => {
    const container = draw({ view: 'vertical' });
    expect(container.querySelectorAll('.arc-name')).toHaveLength(4);
    expect(container.querySelector('.arc-headline')!.classList.contains('at-right')).toBe(true);
  });

  it('leaves the headline out of a small frame, and draws nothing in one too small for the line', () => {
    expect(draw({ width: 200, height: 200 }).querySelector('.arc-headline')).toBeNull();
    expect(draw({ width: 80, height: 80 }).querySelector('svg')).toBeNull();
  });
});
