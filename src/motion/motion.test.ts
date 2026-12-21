/* global FrameRequestCallback */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ChartMotion } from './controller.js';
import { buildEnter } from './engine.js';
import { onMotionProgress } from './tag.js';
import { motionSettings } from './tokens.js';

/** jsdom has no Web Animations; a stand-in that is already finished is enough for the controller. */
function stubAnimate(): ReturnType<typeof vi.fn> {
  const animate = vi.fn(() => ({
    currentTime: 0,
    pause: vi.fn(),
    play: vi.fn(),
    cancel: vi.fn(),
    finished: Promise.resolve(),
  }));
  Object.defineProperty(Element.prototype, 'animate', { value: animate, configurable: true, writable: true });
  return animate;
}

/**
 * The engine asks `instanceof` of SVG classes the test DOM may not expose: jsdom has no `SVGTextElement` or
 * `SVGGeometryElement`, and under Node 20 not even `SVGGElement` reaches the globals. Stand-ins for the missing ones.
 */
function stubMissingSvgClasses(): void {
  for (const name of ['SVGGElement', 'SVGTextElement', 'SVGGeometryElement']) {
    if (typeof (globalThis as Record<string, unknown>)[name] === 'undefined') vi.stubGlobal(name, class {});
  }
}

function unstubAnimate(): void {
  delete (Element.prototype as Partial<Element>).animate;
}

afterEach(() => {
  unstubAnimate();
  globalThis.__FD_MOTION__ = undefined;
  vi.unstubAllGlobals();
});

describe('motionSettings', () => {
  it('is off without Web Animations, whatever the host asks for', () => {
    globalThis.__FD_MOTION__ = { enabled: true };
    expect(motionSettings().enabled).toBe(false);
  });

  it('is on at normal speed by default', () => {
    stubAnimate();
    expect(motionSettings()).toEqual({ speed: 1, enabled: true });
  });

  it('follows the reduced-motion setting', () => {
    stubAnimate();
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    expect(motionSettings().enabled).toBe(false);
    // Storybook's normal and slow modes set a speed and leave the switch unset
    globalThis.__FD_MOTION__ = { speed: 4 };
    expect(motionSettings()).toEqual({ speed: 4, enabled: false });
  });

  it('lets the host override speed and the switch; a bad speed falls back to 1', () => {
    stubAnimate();
    globalThis.__FD_MOTION__ = { speed: 4, enabled: false };
    expect(motionSettings()).toEqual({ speed: 4, enabled: false });
    globalThis.__FD_MOTION__ = { speed: -2 };
    expect(motionSettings().speed).toBe(1);
  });
});

describe('ChartMotion', () => {
  let host: HTMLElement;
  let marks: HTMLElement;
  let motion: ChartMotion;

  beforeEach(() => {
    stubAnimate();
    host = document.createElement('div');
    marks = document.createElement('div');
    marks.innerHTML = '<p>plot</p>';
    host.append(marks);
    document.body.append(host);
    motion = new ChartMotion(host);
    motion.connect();
    // first draw: the entrance (nothing tagged here, so it is over at once)
    expect(motion.before(marks)).toBeNull();
    motion.after(marks, null, null);
  });

  afterEach(() => {
    motion.disconnect();
    host.remove();
  });

  it('treats a plain redraw (resize) as instant', () => {
    expect(motion.before(marks)).toBeNull();
  });

  it('blends a data change: snapshot before, ghost of the old picture after', () => {
    motion.dataChanged();
    const snap = motion.before(marks);
    expect(snap).not.toBeNull();
    marks.innerHTML = '<p>new plot</p>';
    motion.after(marks, snap, null);
    expect(marks.querySelector('.fd-motion-ghost')?.textContent).toBe('plot');
    // the next redraw is a resize again
    expect(motion.before(marks)).toBeNull();
  });

  it('crossfades a theme change', () => {
    motion.themeChanged();
    expect(motion.before(marks)).not.toBeNull();
  });

  it('makes the next draw the entrance when asked, then leaves data changes to the update again', () => {
    motion.replayEntrance();
    motion.dataChanged();
    expect(motion.before(marks)).toBeNull();
    marks.innerHTML = '<p>new plot</p>';
    motion.after(marks, null, null); // nothing tagged: the entrance is over at once
    expect(marks.querySelector('.fd-motion-ghost')).toBeNull();
    motion.dataChanged();
    expect(motion.before(marks)).not.toBeNull();
  });

  it('skips the update when motion is off', () => {
    globalThis.__FD_MOTION__ = { enabled: false };
    motion.dataChanged();
    expect(motion.before(marks)).toBeNull();
  });
});

describe('ChartMotion updates', () => {
  let host: HTMLElement;
  let marks: HTMLElement;
  let motion: ChartMotion;

  beforeEach(() => {
    stubAnimate();
    host = document.createElement('div');
    marks = document.createElement('div');
    host.append(marks);
    document.body.append(host);
    motion = new ChartMotion(host);
    motion.connect();
    // an untagged first draw: its entrance is over at once
    marks.innerHTML = '<p>loading</p>';
    motion.after(marks, null, null);
    // then a plain redraw with keyed marks (HTML ones: the update treats any keyed mark alike)
    marks.innerHTML = '<div><p data-m="label" data-m-key="a">a</p><p data-m="label" data-m-key="b">b</p></div>';
    motion.after(marks, null, null);
  });

  afterEach(() => {
    motion.disconnect();
    host.remove();
  });

  it('lets a keyed mark the new state no longer has dissolve with the old picture', () => {
    motion.dataChanged();
    const snap = motion.before(marks);
    marks.innerHTML = '<div><p data-m="label" data-m-key="a">a</p></div>';
    stubMissingSvgClasses();
    // `a` moved (jsdom lays nothing out, so say where it is now): it travels, shown by its new self
    marks.querySelector('p')!.getBoundingClientRect = () => new DOMRect(50, 0, 10, 10);
    motion.after(marks, snap, null);
    const ghost = marks.querySelector('.fd-motion-ghost')!;
    const opacityOf = (key: string) =>
      (ghost.querySelector(`[data-m-key="${key}"]`) as HTMLElement).style.opacity;
    expect(opacityOf('a')).toBe('0'); // shown by its new self
    expect(opacityOf('b')).toBe(''); // gone: dissolves
  });

  it('shows the copies that dissolve before the ghost enters the page, so none fades back in from nothing', () => {
    motion.dataChanged();
    const snap = motion.before(marks);
    marks.innerHTML = '<div><p data-m="label" data-m-key="a">a</p></div>';
    stubMissingSvgClasses();
    marks.querySelector('p')!.getBoundingClientRect = () => new DOMRect(50, 0, 10, 10);
    const append = marks.append.bind(marks);
    let gone: string | undefined;
    marks.append = (...nodes: (Node | string)[]) => {
      const ghost = nodes.find((n): n is HTMLElement => n instanceof HTMLElement && n.classList.contains('fd-motion-ghost'));
      if (ghost) gone = (ghost.querySelector('[data-m-key="b"]') as HTMLElement).style.opacity;
      append(...nodes);
    };
    motion.after(marks, snap, null);
    expect(gone).toBe('');
  });

  describe('replayEntrance', () => {
    let frames: FrameRequestCallback[];
    let animate: ReturnType<typeof vi.fn>;

    beforeEach(() => {
      frames = [];
      vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
      stubMissingSvgClasses();
      animate = Element.prototype.animate as ReturnType<typeof vi.fn>;
      animate.mockClear();
    });

    const nextFrame = () => frames.splice(0).forEach((cb) => cb(0));

    it('plays the entrance with the new data when the data follows, never an update', () => {
      motion.replayEntrance();
      motion.dataChanged();
      expect(motion.before(marks)).toBeNull();
      marks.innerHTML = '<div><p data-m="label" data-m-key="c">c</p></div>';
      motion.after(marks, null, null);
      expect(animate).toHaveBeenCalled();
      expect(marks.querySelector('.fd-motion-ghost')).toBeNull();
      // the draw took the request: the frame after does not replay it again
      animate.mockClear();
      nextFrame();
      expect(animate).not.toHaveBeenCalled();
    });

    it('replays the current picture when nothing redraws', () => {
      motion.replayEntrance();
      expect(animate).not.toHaveBeenCalled();
      nextFrame();
      expect(animate).toHaveBeenCalled();
    });
  });

  it('carries a running update over a redraw instead of dropping it', () => {
    motion.dataChanged();
    const snap = motion.before(marks);
    marks.innerHTML = '<div><p data-m="label" data-m-key="a">a</p></div>';
    motion.after(marks, snap, null);
    // a resize redraws: the chart clears its root, ghost included
    marks.innerHTML = '<div><p data-m="label" data-m-key="a">a</p></div>';
    expect(motion.before(marks)).toBeNull();
    motion.after(marks, null, null);
    expect(marks.querySelector('.fd-motion-ghost')).not.toBeNull();
  });
});

describe('progress role', () => {
  it('holds a self-painted mark at 0 until the entrance plays, and lands it on 1 when cancelled', () => {
    stubAnimate();
    stubMissingSvgClasses();
    const root = document.createElement('div');
    const canvas = document.createElement('canvas');
    root.append(canvas);
    document.body.append(root);
    const paint = vi.fn();
    onMotionProgress(canvas, paint, { d: 100, dur: 900 });
    expect(canvas.getAttribute('data-m')).toBe('progress');

    const tl = buildEnter({ shell: null, marks: root }, { speed: 1, enabled: true });
    expect(paint).toHaveBeenLastCalledWith(0);
    expect(tl.length).toBeGreaterThanOrEqual(600 + 100 + 900);
    tl.cancel();
    expect(paint).toHaveBeenLastCalledWith(1);
    root.remove();
  });
});
