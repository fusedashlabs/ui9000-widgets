import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform, type ZoomTransform } from 'd3-zoom';

import { motionSettings } from '../../../motion/tokens.js';

const MAX_ZOOM = 8;
const ZOOM_MS = 320;
const RESET_MS = 450;
/** The plane's centre line, across the drawing. */
const CENTER_X = 600;
/** Wheel events closer together than this, in milliseconds, are one scroll: a trackpad keeps sending them after a flick. */
const SCROLL_GAP = 200;
/** How far a finger goes, in pixels, before its direction is settled. */
const SWIPE_SLOP = 5;

/** The parts of a mouse, touch or wheel event that decide whether it moves the view. */
export interface ViewEvent {
  type: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  button?: number;
  touches?: { length: number };
  target?: EventTarget | null;
}

/**
 * A plain wheel never zooms (`onWheel` moves along the plane with it): zooming takes Ctrl or Cmd, which a trackpad pinch sends too. With the whole plane in
 * view there is nowhere to pan, so one finger scrolls the page as well and only a pinch reaches the map.
 */
export function allowViewEvent(event: ViewEvent, zoomed: boolean): boolean {
  if (event.type === 'wheel') return !!event.ctrlKey || !!event.metaKey;
  if (event.type === 'touchstart') return zoomed || (event.touches?.length ?? 0) > 1;
  // With Cmd or Alt, a double click resets the view instead of zooming in.
  if (event.type === 'dblclick' && (event.metaKey || event.altKey)) return false;
  // Two quick clicks on seats pick seats.
  if (event.type === 'dblclick' && (event.target as Element | null)?.closest?.('[data-seat]')) return false;
  return !event.ctrlKey && !event.button;
}

export interface SeatMapView {
  readonly svg: SVGSVGElement;
  zoomBy(factor: number): void;
  reset(): void;
  /** Zoomed in: brings a point of the drawing to the middle, as far as the edges allow. */
  center(x: number, y: number): void;
  /** Free height under the drawing, in its units: the plane sits in the middle of it all, and zoomed it reaches the end. */
  setRoom(room: number): void;
  /** The drawing's height changed: the edges move, and the view goes back to the whole plane. */
  resize(height: number): void;
  destroy(): void;
}

/** Zooms and pans the drawing inside its frame, never past its edges. `onChange` says whether it is zoomed in. */
export function createSeatMapView(
  svg: SVGSVGElement,
  layer: SVGGElement,
  height: number,
  onChange: (zoomed: boolean) => void,
): SeatMapView {
  const root = select<SVGSVGElement, unknown>(svg);
  let frame = 0;
  /** Where a zoom under way is heading, so quick clicks add up. */
  let target: number | null = null;
  /** On the way back: counts as the whole plane from the start, so the reset button slides away at once. */
  let resetting = false;

  const stop = () => {
    cancelAnimationFrame(frame);
    target = null;
    resetting = false;
  };

  const behavior = zoom<SVGSVGElement, unknown>()
    .scaleExtent([1, MAX_ZOOM])
    .filter((event: ViewEvent) => allowViewEvent(event, zoomTransform(svg).k > 1))
    .on('zoom', (event: { transform: ZoomTransform; sourceEvent: unknown }) => {
      // The viewer's own zoom or pan takes over from a button's.
      if (event.sourceEvent) stop();
      layer.setAttribute('transform', event.transform.toString());
      onChange(event.transform.k > 1 && !resetting);
    });

  /** Height of the drawing, and of the free space under it that the plane may use too. */
  let drawn = height;
  let room = 0;
  type Box = [[number, number], [number, number]];
  const drawing = (): Box => [[0, 0], [1200, drawn]];
  const frameBox = (): Box => [[0, 0], [1200, drawn + room]];
  /** The whole plane, in the middle of the height it has. */
  const whole = () => zoomIdentity.translate(0, room / 2);

  const setEdges = (h: number) => {
    drawn = h;
    behavior.extent(frameBox()).translateExtent(drawing());
  };
  setEdges(height);

  // Zooming follows the pointer along the plane only: across it, the centre line keeps its place on screen.
  // Set by the event itself, as a wheel or pinch at the zoom limit leaves the scale as it was.
  let zooming = false;
  /** One finger on the zoomed plane: where it started, and the direction its swipe keeps to once that is clear. */
  let swipe: { x: number; y: number; along: 'x' | 'y' | null } | null = null;
  const insideEdges = behavior.constrain();
  behavior.constrain((next, extent, edges) => {
    const now = zoomTransform(svg);
    if (!zooming && next.k === now.k) {
      if (!swipe) return insideEdges(next, extent, edges);
      const x = swipe.along === 'x' ? next.x : now.x;
      const y = swipe.along === 'y' ? next.y : now.y;
      return insideEdges(zoomIdentity.translate(x, y).scale(next.k), extent, edges);
    }
    const x = now.applyX(CENTER_X) - CENTER_X * next.k;
    return insideEdges(zoomIdentity.translate(x, next.y).scale(next.k), extent, edges);
  });
  // Before the zoom's own listeners, which stop the event.
  root.on('wheel.kind mousedown.kind', (event: Event) => {
    zooming = event.type === 'wheel';
  });
  root.on('touchstart.kind touchmove.kind touchend.kind touchcancel.kind', (event: TouchEvent) => {
    const { touches, type } = event;
    zooming = touches.length > 1;
    if (touches.length !== 1) {
      swipe = null;
      return;
    }
    const { clientX: x, clientY: y } = touches[0];
    // Down, or the last finger left of a pinch. A swipe goes up and down or sideways, as a page scrolls.
    if (!swipe || type !== 'touchmove') swipe = { x, y, along: null };
    const [across, down] = [Math.abs(x - swipe.x), Math.abs(y - swipe.y)];
    if (!swipe.along && Math.max(across, down) >= SWIPE_SLOP) swipe.along = across > down ? 'x' : 'y';
  });
  // A double click's way in: straight there, where d3's own curve would sway off the centre line.
  behavior.interpolate(([ax, ay, aw], [bx, by, bw]) => (t) => {
    const w = aw * (bw / aw) ** t;
    const done = aw === bw ? t : (w - aw) / (bw - aw);
    return [ax + (bx - ax) * done, ay + (by - ay) * done, w];
  });
  // Safari would otherwise select the text a drag passes over: the legend, the header, the page around the map.
  root.on('selectstart.drag', (event: Event) => event.preventDefault());
  root.call(behavior);

  /** Runs `at` from 0 to 1, eased; at once when motion is off. */
  const ease = (ms: number, at: (t: number) => void) => {
    cancelAnimationFrame(frame);
    const { enabled, speed } = motionSettings();
    if (!enabled) {
      at(1);
      target = null;
      resetting = false;
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / (ms / speed));
      at(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(step);
      else stop();
    };
    frame = requestAnimationFrame(step);
  };

  const reset = () => {
    const from = zoomTransform(svg);
    target = 1;
    resetting = true;
    onChange(false);
    ease(RESET_MS, (t) =>
      root.call(
        behavior.transform,
        t === 1
          ? whole()
          : zoomIdentity.translate(from.x * (1 - t), from.y + (whole().y - from.y) * t).scale(from.k + (1 - from.k) * t),
      ),
    );
  };

  // A plain wheel moves along the zoomed plane, never across it: the cabin fits the card's width at any zoom, and a
  // trackpad swipe is rarely straight. One scroll stays with whatever it began on, the plane or the page: scrolling
  // down the page is not caught by a plane that comes under the pointer, and a flick along it does not run on into the
  // page. A scroll that starts at the edge it heads for goes to the page.
  const card = (svg.parentElement ?? svg) as HTMLElement;
  const host = svg.ownerDocument.defaultView;
  let lastWheel = -Infinity;
  let scrolls: 'plane' | 'page' | null = null;

  const isZoom = (event: WheelEvent) => event.ctrlKey || event.metaKey;

  // On the window, as a scroll that began elsewhere on the page has to be known here too.
  const trackScroll = (event: WheelEvent) => {
    if (isZoom(event) || event.timeStamp - lastWheel > SCROLL_GAP) scrolls = null;
    lastWheel = event.timeStamp;
    if (!event.composedPath().includes(card)) scrolls = 'page';
  };

  /** Moves along the plane by a wheel's distance in screen pixels; false when it is at that end already. */
  const scrollBy = (event: WheelEvent): boolean => {
    const pixels = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? svg.clientHeight : 1;
    const from = zoomTransform(svg);
    const perUnit = (svg.getScreenCTM?.()?.a || 1) * from.k;
    zooming = false;
    root.call(behavior.translateBy, 0, (-event.deltaY * pixels) / perUnit);
    return Math.abs(zoomTransform(svg).y - from.y) > 0.01;
  };

  const onWheel = (event: WheelEvent) => {
    if (isZoom(event) || scrolls === 'page') return;
    // Sideways so far: not decided yet.
    if (!scrolls && Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    // The browser no longer lets go of a scroll it has begun itself.
    const moved = event.cancelable && !resetting && zoomTransform(svg).k > 1 && scrollBy(event);
    scrolls ??= moved ? 'plane' : 'page';
    if (scrolls === 'plane') event.preventDefault();
  };

  host?.addEventListener('wheel', trackScroll, { capture: true, passive: true });
  card.addEventListener('wheel', onWheel, { passive: false });

  root.on('dblclick.reset', (event: MouseEvent) => {
    if (event.metaKey || event.altKey) reset();
  });

  return {
    svg,
    zoomBy(factor) {
      const from = zoomTransform(svg).k;
      const to = Math.min(MAX_ZOOM, Math.max(1, (target ?? from) * factor));
      target = to;
      resetting = false;
      ease(ZOOM_MS, (t) => root.call(behavior.scaleTo, t === 1 ? to : from * (to / from) ** t));
    },
    reset,
    center(x, y) {
      zooming = false;
      if (zoomTransform(svg).k > 1) root.call(behavior.translateTo, x, y);
    },
    setRoom(next) {
      if (Math.abs(next - room) < 0.5) return;
      // The legend folded or opened: slide there. Otherwise the card is being resized: keep up with it.
      const slide = !next !== !room;
      room = next;
      setEdges(drawn);
      // A zoom under way ends inside the new edges by itself.
      if (target !== null) return;
      const from = zoomTransform(svg);
      const to = insideEdges(from, frameBox(), drawing());
      const at = (t: number) =>
        root.call(
          behavior.transform,
          t === 1 ? to : zoomIdentity.translate(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t).scale(from.k),
        );
      if (slide) ease(ZOOM_MS, at);
      else at(1);
    },
    resize(h) {
      stop();
      setEdges(h);
      root.call(behavior.transform, whole());
    },
    destroy() {
      stop();
      host?.removeEventListener('wheel', trackScroll, { capture: true });
      card.removeEventListener('wheel', onWheel);
      root.on('.zoom', null).on('.reset', null).on('.kind', null).on('.drag', null);
    },
  };
}
