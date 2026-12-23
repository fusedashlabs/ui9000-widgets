import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform, type ZoomTransform } from 'd3-zoom';

import { motionSettings } from '../../../motion/tokens.js';

const MAX_ZOOM = 8;
const ZOOM_MS = 320;
const RESET_MS = 450;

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
 * A plain wheel scrolls the page: zooming takes Ctrl or Cmd, which a trackpad pinch sends too. With the whole plane in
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

  const setEdges = (h: number) => {
    const edges: [[number, number], [number, number]] = [
      [0, 0],
      [1200, h],
    ];
    behavior.extent(edges).translateExtent(edges);
  };
  setEdges(height);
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
          ? zoomIdentity
          : zoomIdentity.translate(from.x * (1 - t), from.y * (1 - t)).scale(from.k + (1 - from.k) * t),
      ),
    );
  };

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
      if (zoomTransform(svg).k > 1) root.call(behavior.translateTo, x, y);
    },
    resize(h) {
      stop();
      setEdges(h);
      root.call(behavior.transform, zoomIdentity);
    },
    destroy() {
      stop();
      root.on('.zoom', null).on('.reset', null);
    },
  };
}
