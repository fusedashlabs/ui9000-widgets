import { afterEach, describe, expect, it, vi } from 'vitest';

import { MOTION_ENTRANCE_EVENT } from '../../../motion/controller.js';
import networkFixture from '../../../stories/fixtures/network-graph.fusedash.json';
import { graphThemeColors } from '../lib/theme.js';
import {
  normalizeNetworkGraphData,
  scaleLinkWidthByMax,
  visibleNodeIds,
  type NetworkGraphInput,
} from '../lib/index.js';
import {
  allowZoomEvent,
  networkNodeElement,
  networkNodeTagElement,
  panNetworkGraph,
  zoomNetworkGraph,
  renderNetworkGraph,
  resetNetworkGraph,
  returnNetworkGraphHome,
  resizeNetworkGraph,
  setNetworkGraphActive,
  setNetworkGraphPointed,
  setNetworkGraphSelectedLabel,
  setNetworkGraphColors,
  stopNetworkGraph,
  updateNetworkGraphVisibility,
} from '../render/draw.js';

const MODEL = normalizeNetworkGraphData(networkFixture as NetworkGraphInput);
const measure = (text: string): number => text.length * 6;
const mounted: HTMLElement[] = [];

function draw(extra = {}, model = MODEL): HTMLElement {
  const container = document.createElement('div');
  mounted.push(container);
  renderNetworkGraph(container, { model, visibleIds: null, measure, ...extra });
  return container;
}

afterEach(() => {
  while (mounted.length) stopNetworkGraph(mounted.pop() as HTMLElement);
});

/** Node centres, so a change that reshuffles the layout is visible in a test. */
function transforms(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('g.node')).map(
    (g) => g.getAttribute('transform') ?? '',
  );
}

const nodeNamed = (container: HTMLElement, id: string): Element =>
  networkNodeElement(container, id)?.closest('g.node') as Element;

describe('renderNetworkGraph', () => {
  it('draws one group per node and one line per link', () => {
    const container = draw();
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelectorAll('g.node')).toHaveLength(10);
    expect(container.querySelectorAll('line.link-line')).toHaveLength(9);
  });

  it('draws on the fixed canvas, whatever the size of the widget', () => {
    const svg = draw().querySelector('svg');
    expect(svg?.getAttribute('viewBox')).toBe(`-800 ${1375 * -0.35} 2000 1375`);
  });

  it('lays the graph out inside the dashed circle before the first paint', () => {
    const container = draw();
    const [outer] = Array.from(container.querySelectorAll('.graph-decor circle'));
    const radius = Number(outer.getAttribute('r'));
    const cx = Number(outer.getAttribute('cx'));
    const cy = Number(outer.getAttribute('cy'));
    for (const value of transforms(container)) {
      const [x, y] = value.match(/-?[\d.]+/g)?.map(Number) ?? [];
      expect(Math.hypot(x - cx, y - cy)).toBeLessThanOrEqual(radius);
    }
  });

  it('draws small nodes as rings and large ones filled', () => {
    const model = normalizeNetworkGraphData({
      nodes: Array.from({ length: 8 }, (_, i) => ({
        id: `n${i}`,
        label: `N ${i}`,
        value: 10 ** i,
      })),
      links: [],
    });
    const container = draw({}, model);
    const rings = Array.from(container.querySelectorAll('.node-background')).map((node) =>
      node.getAttribute('data-ring'),
    );
    expect(rings).toContain('true');
    expect(rings).toContain('false');
  });

  it('names every node under its circle, cutting a long name', () => {
    const model = normalizeNetworkGraphData({
      nodes: [{ id: 'a', label: 'A very long node name '.repeat(6), value: 1 }],
      links: [],
    });
    const container = draw({}, model);
    expect(container.querySelector('.node-label-title')?.textContent).toContain('...');
    expect(container.querySelector('.node-label title')?.textContent).toContain('A very long');
  });
});

describe('selection', () => {
  const ids = MODEL.nodes.map((node) => node.id);

  it('reports a click on a node and clears it on a second click', () => {
    const onSelect = vi.fn();
    const container = draw({ onSelect });
    const area = nodeNamed(container, ids[0]).querySelector('.node-drag-area') as Element;
    area.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onSelect).toHaveBeenLastCalledWith(ids[0]);
    area.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it('drops the selection when the timeline or the legend hides the node', () => {
    const onSelect = vi.fn();
    const container = draw({ onSelect });
    setNetworkGraphActive(container, ids[0]);
    updateNetworkGraphVisibility(container, new Set(ids.slice(1)));
    expect(onSelect).toHaveBeenLastCalledWith(null);
    const opacities = Array.from(container.querySelectorAll<SVGGElement>('.node-visual')).map(
      (node) => node.style.opacity,
    );
    expect(opacities.every((opacity) => opacity === '1')).toBe(true);
  });

  it('clears the selection on a click on the empty canvas', () => {
    const onSelect = vi.fn();
    const container = draw({ activeNodeId: ids[0], onSelect });
    container.querySelector('svg')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('dims what is not related to the selected node', () => {
    const container = draw();
    setNetworkGraphActive(container, ids[0]);
    const colors = graphThemeColors('light');
    const opacities = Array.from(
      container.querySelectorAll<SVGGElement>('.node-visual'),
    ).map((node) => node.style.opacity);
    expect(opacities).toContain(String(colors.dimmedOpacity));
    expect(opacities).toContain('1');
    const strokes = Array.from(container.querySelectorAll('line.link-line')).map((line) =>
      line.getAttribute('stroke'),
    );
    expect(strokes).toContain(colors.linkDimmed);
  });

  it('brightens the links of the hovered node, also while another node is selected', () => {
    const colors = graphThemeColors('light');
    const hoveredId = 'capital_one';
    const container = draw();
    const strokes = () =>
      Array.from(container.querySelectorAll('line.link-line')).map((line) => line.getAttribute('stroke'));
    const hover = (type: string) =>
      nodeNamed(container, hoveredId).querySelector('.node-drag-area')?.dispatchEvent(new MouseEvent(type));
    const touching = MODEL.links.map((link) => link.source === hoveredId || link.target === hoveredId);
    expect(touching.filter(Boolean).length).toBeGreaterThan(0);

    hover('mouseenter');
    strokes().forEach((stroke, index) => expect(stroke).toBe(touching[index] ? colors.linkHover : colors.link));
    hover('mouseleave');
    expect(strokes().every((stroke) => stroke === colors.link)).toBe(true);

    // With Citigroup selected, its own links keep their selected look; the hovered node's others brighten.
    setNetworkGraphActive(container, 'citigroup');
    hover('mouseenter');
    MODEL.links.forEach((link, index) => {
      const stroke = strokes()[index];
      if (link.source === 'citigroup' || link.target === 'citigroup') expect(stroke).toMatch(/^url\(#graph-link-/);
      else expect(stroke).toBe(touching[index] ? colors.linkHover : colors.linkDimmed);
    });
  });

  it('marks a node pointed at from the connections list, and reports hovers to the page', () => {
    const colors = graphThemeColors('light');
    const onHover = vi.fn();
    const container = draw({ onHover });
    const id = 'capital_one';
    const group = nodeNamed(container, id);
    const disc = () => (group.querySelector('.node-pointed-disc') as SVGCircleElement).style.opacity;
    const ring = () => (group.querySelector('.node-selected-ring') as SVGCircleElement).style.opacity;
    const strokes = () =>
      Array.from(container.querySelectorAll('line.link-line')).map((line) => line.getAttribute('stroke'));
    const touching = MODEL.links.map((link) => link.source === id || link.target === id);

    expect(disc()).toBe('0');
    expect(setNetworkGraphPointed(container, id)).toBe(true);
    expect(disc()).toBe('1');
    expect(ring()).toBe('1');
    strokes().forEach((stroke, index) => expect(stroke).toBe(touching[index] ? colors.linkHover : colors.link));
    setNetworkGraphPointed(container, null);
    expect(disc()).toBe('0');
    expect(ring()).toBe('0');

    const area = group.querySelector('.node-drag-area') as Element;
    area.dispatchEvent(new MouseEvent('mouseenter'));
    expect(onHover).toHaveBeenLastCalledWith(id);
    // A hover in the graph itself shows the ring but not the disc.
    expect(disc()).toBe('0');
    area.dispatchEvent(new MouseEvent('mouseleave'));
    expect(onHover).toHaveBeenLastCalledWith(null);
  });

  it('widens the links of the selected node with their value and tags them with it', () => {
    const container = draw({ activeNodeId: 'citigroup' });
    const lines = Array.from(container.querySelectorAll<SVGLineElement>('line.link-line'));
    const width = (index: number) => Number(lines[index].getAttribute('stroke-width'));
    // link1 (12,600) is the largest link, link7 (1,900) one of the smallest of Citigroup's.
    expect(width(0)).toBe(scaleLinkWidthByMax(12600, MODEL.maxLinkValue));
    expect(width(0)).toBeGreaterThan(width(6));
    expect(width(6)).toBeGreaterThan(1);
    // Not Citigroup's: Wells Fargo – Truist stays a thin dimmed line.
    expect(lines[7].getAttribute('stroke')).toBe(graphThemeColors('light').linkDimmed);
    expect(lines[0].getAttribute('stroke')).toMatch(/^url\(#graph-link-/);
    const tags = Array.from(container.querySelectorAll('.link-tag text')).map((t) => t.textContent);
    expect(tags).toEqual(['12.6K', '11.7K', '4.8K', '3.2K', '2.4K', '2.4K', '1.9K']);
  });

  it('runs a chevron pattern along each link of the selected node', () => {
    const container = draw({ activeNodeId: 'citigroup' });
    const paths = Array.from(container.querySelectorAll<SVGPathElement>('path.link-chevrons'));
    expect(paths).toHaveLength(container.querySelectorAll('.link-tag').length);
    for (const path of paths) {
      expect(path.getAttribute('fill')).toBe(graphThemeColors('light').linkChevron);
      expect(path.getAttribute('stroke')).toBeNull();
    }
  });

  it('holds a selected link\'s tag and chevrons back until the entrance has drawn the link', async () => {
    let land = (): void => undefined;
    const drawing = { playState: 'paused', finished: new Promise<void>((ok) => (land = ok)) };
    const proto = SVGElement.prototype as unknown as { getAnimations?: () => unknown[] };
    const had = Object.prototype.hasOwnProperty.call(proto, 'getAnimations');
    const own = proto.getAnimations;
    proto.getAnimations = function (this: Element) {
      return this.matches('line.link-line') ? [drawing] : [];
    };
    try {
      const container = draw({ activeNodeId: 'citigroup' });
      container.dispatchEvent(new Event(MOTION_ENTRANCE_EVENT));
      const parts = () =>
        Array.from(container.querySelectorAll<SVGElement>('.link-tag-body, path.link-chevrons'));
      expect(parts()).toHaveLength(14);
      await Promise.resolve();
      expect(parts().every((part) => part.style.opacity === '0')).toBe(true);
      land();
      await new Promise((ok) => setTimeout(ok, 0));
      expect(parts().every((part) => part.style.opacity === '')).toBe(true);
    } finally {
      if (had) proto.getAnimations = own;
      else delete proto.getAnimations;
    }
  });

  it('shows a selected link\'s tag and chevrons at once when no entrance is drawing it', async () => {
    const container = draw({ activeNodeId: 'citigroup' });
    await Promise.resolve();
    const parts = Array.from(container.querySelectorAll<SVGElement>('.link-tag-body, path.link-chevrons'));
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.every((part) => part.style.opacity !== '0')).toBe(true);
  });

  it('names the selected node and its value in a tag, in place of its plain name', () => {
    const container = draw({ activeNodeId: 'citigroup' });
    const node = nodeNamed(container, 'citigroup');
    expect(node.querySelector('.node-tag > text')?.textContent).toBe('Citigroup2,405.7');
    expect((node.querySelector('.node-label') as SVGGElement).style.opacity).toBe('0');
    // Raised above every other node, so nothing covers the tag.
    expect(container.querySelector('.node-layer')?.lastElementChild).toBe(node);
  });

  it('collapses the tag into the bold name with its badge, and expands it again', () => {
    const onSelectedLabelChange = vi.fn();
    const container = draw({ activeNodeId: 'citigroup', onSelectedLabelChange });
    const node = nodeNamed(container, 'citigroup');
    const label = () => node.querySelector('.node-label') as SVGGElement;
    const collapse = node.querySelector('.node-tag .node-label-collapse') as SVGGElement;
    expect(collapse.getAttribute('aria-label')).toBe('Collapse label');
    // Hidden until the tag is hovered: the node alone does not show it.
    expect(collapse.style.opacity).toBe('0');
    const area = node.querySelector('.node-drag-area')!;
    area.dispatchEvent(new MouseEvent('mouseenter'));
    expect(collapse.style.opacity).toBe('0');
    area.dispatchEvent(new MouseEvent('mouseleave'));
    node.querySelector('.node-tag')!.dispatchEvent(new MouseEvent('mouseenter'));
    expect(collapse.style.opacity).toBe('1');

    collapse.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onSelectedLabelChange).toHaveBeenLastCalledWith('name');
    expect(node.querySelector('.node-tag')).toBeNull();
    expect(networkNodeTagElement(container, 'citigroup')).toBeNull();
    expect(label().style.opacity).toBe('1');
    expect(label().querySelector('.node-label-title')?.getAttribute('font-weight')).toBe('700');
    // Its neighbours' names stay regular: only the selected name is bold.
    const link = MODEL.links.find((item) => item.source === 'citigroup' || item.target === 'citigroup')!;
    const neighbor = link.source === 'citigroup' ? link.target : link.source;
    expect(nodeNamed(container, neighbor).querySelector('.node-label-title')?.getAttribute('font-weight')).toBe('400');
    // A shadow in the page colour lifts it off the links and tags it crosses.
    expect(label().querySelector('.node-label-title')?.getAttribute('filter')).toMatch(/^url\(#graph-label-shadow-/);
    // Still selected: the links keep their selected look.
    expect(container.querySelectorAll('.link-tag').length).toBeGreaterThan(0);

    const expand = label().querySelector('.node-label-expand') as SVGGElement;
    expect(expand.getAttribute('aria-label')).toBe('Expand label');
    // One box under the name, its value and the gap to the badge, so the pointer can cross to it.
    const hit = label().querySelector('.node-label-hit') as SVGRectElement;
    // To the badge's far edge, not its middle.
    expect(Number(hit.getAttribute('x')) + Number(hit.getAttribute('width'))).toBeGreaterThanOrEqual(
      Number(expand.getAttribute('transform')!.match(/translate\(([-\d.]+)/)![1]) +
        Number(expand.querySelector('circle')!.getAttribute('r')),
    );
    // Shown by the name and value, not the node.
    area.dispatchEvent(new MouseEvent('mouseenter'));
    expect(expand.style.opacity).toBe('0');
    area.dispatchEvent(new MouseEvent('mouseleave'));
    label().dispatchEvent(new MouseEvent('mouseenter'));
    expect(expand.style.opacity).toBe('1');
    label().dispatchEvent(new MouseEvent('mouseleave'));
    expect(expand.style.opacity).toBe('0');
    expand.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(onSelectedLabelChange).toHaveBeenLastCalledWith('tag');
    expect(label().querySelector('.node-label-hit')).toBeNull();
    expect(node.querySelector('.node-tag > text')?.textContent).toBe('Citigroup2,405.7');
    expect(label().style.opacity).toBe('0');
    // Every name keeps the same shadow.
    expect(label().querySelector('.node-label-title')?.getAttribute('filter')).toMatch(/^url\(#graph-label-shadow-/);
  });

  it('keeps a collapsed label for the next selection, and takes one from the host', () => {
    const container = draw({ activeNodeId: 'citigroup', selectedLabel: 'name' });
    expect(container.querySelector('.node-tag')).toBeNull();
    setNetworkGraphActive(container, ids[1]);
    expect(container.querySelector('.node-tag')).toBeNull();
    expect(nodeNamed(container, ids[1]).querySelector('.node-label-expand')).not.toBeNull();
    setNetworkGraphSelectedLabel(container, 'tag');
    expect(nodeNamed(container, ids[1]).querySelector('.node-tag')).not.toBeNull();
  });

  it('takes the tags and wide links away when the selection is cleared', () => {
    const container = draw({ activeNodeId: 'citigroup' });
    setNetworkGraphActive(container, null);
    expect(container.querySelectorAll('.link-tag, .node-tag, .link-chevrons')).toHaveLength(0);
    const widths = new Set(
      Array.from(container.querySelectorAll('line.link-line')).map((l) => l.getAttribute('stroke-width')),
    );
    expect(widths).toEqual(new Set(['1']));
  });

  it('drops the tag and wide line of a link the filter hides', () => {
    const container = draw({ activeNodeId: 'citigroup' });
    const shown = new Set(MODEL.nodes.map((node) => node.id).filter((id) => id !== 'fifth_third_bancorp'));
    updateNetworkGraphVisibility(container, shown);
    const tags = Array.from(container.querySelectorAll('.link-tag text')).map((t) => t.textContent);
    expect(tags).not.toContain('12.6K');
    expect(tags).toHaveLength(6);
  });

  it('shows each node value under its name', () => {
    const container = draw();
    expect(nodeNamed(container, 'wells_fargo').querySelector('.node-label-value')?.textContent).toBe(
      '1,940.1',
    );
  });

  it('opens the focus view from the + of the selected node', () => {
    const onOpenFocus = vi.fn();
    const container = draw({ activeNodeId: ids[0], onOpenFocus });
    const plus = nodeNamed(container, ids[0]).querySelector('.node-plus') as Element;
    plus.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onOpenFocus).toHaveBeenCalledWith(ids[0]);
  });

  it('repaints for a theme without moving a node', () => {
    const container = draw();
    const before = transforms(container);
    setNetworkGraphColors(container, 'dark', []);
    expect(transforms(container)).toEqual(before);
    expect(container.querySelector('.node-halo')?.getAttribute('fill')).toBe(
      graphThemeColors('dark').nodeHalo,
    );
  });
});

describe('updateNetworkGraphVisibility', () => {
  it('hides filtered nodes in place', () => {
    const container = draw();
    const svg = container.querySelector('svg');
    const visible = visibleNodeIds(MODEL, { leftSlider: 3, rightSlider: 7 });

    expect(updateNetworkGraphVisibility(container, visible)).toBe(true);
    expect(container.querySelector('svg')).toBe(svg);

    const hidden = Array.from(container.querySelectorAll<SVGGElement>('g.node')).filter(
      (node) => node.style.opacity === '0',
    );
    expect(hidden).toHaveLength(MODEL.nodes.length - (visible?.size ?? 0));
  });

  it('restores everything when the filter is cleared', () => {
    const container = draw();
    updateNetworkGraphVisibility(container, new Set());
    updateNetworkGraphVisibility(container, null);
    for (const node of container.querySelectorAll<SVGGElement>('g.node')) {
      expect(node.style.opacity).toBe('1');
    }
    for (const line of container.querySelectorAll<SVGLineElement>('line.link-line')) {
      expect(line.style.opacity).toBe('1');
    }
  });

  it('reports false when no graph is mounted', () => {
    expect(updateNetworkGraphVisibility(document.createElement('div'), null)).toBe(false);
  });
});

describe('resizeNetworkGraph', () => {
  it('leaves the layout to the view box', () => {
    const container = draw();
    const before = transforms(container);
    expect(resizeNetworkGraph(container, 400, 300)).toBe(true);
    expect(transforms(container)).toEqual(before);
  });

  it('rejects an empty frame and an unmounted container', () => {
    expect(resizeNetworkGraph(draw(), 0, 300)).toBe(false);
    expect(resizeNetworkGraph(document.createElement('div'), 400, 300)).toBe(false);
  });
});

describe('allowZoomEvent', () => {
  const canvas = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  node.setAttribute('class', 'node');
  const inNode = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  node.append(inNode);
  canvas.append(node);

  it('keeps a plain wheel for the page unless wheel zoom is on', () => {
    expect(allowZoomEvent({ type: 'wheel' }, false)).toBe(false);
    expect(allowZoomEvent({ type: 'wheel', ctrlKey: true }, false)).toBe(true);
    expect(allowZoomEvent({ type: 'wheel', metaKey: true }, false)).toBe(true);
    expect(allowZoomEvent({ type: 'wheel' }, true)).toBe(true);
  });

  it('pans with the main button only', () => {
    expect(allowZoomEvent({ type: 'mousedown', button: 0, target: canvas }, false)).toBe(true);
    expect(allowZoomEvent({ type: 'mousedown', button: 1, target: canvas }, false)).toBe(false);
    expect(allowZoomEvent({ type: 'mousedown', button: 2, target: canvas }, false)).toBe(false);
    // ctrl+click is a right click on macOS.
    expect(allowZoomEvent({ type: 'mousedown', button: 0, ctrlKey: true, target: canvas }, false)).toBe(
      false,
    );
  });

  it('leaves a press on a node to the node drag', () => {
    expect(allowZoomEvent({ type: 'mousedown', button: 0, target: inNode }, false)).toBe(false);
  });

  it('zooms in on a plain double click, not on one that resets the view', () => {
    expect(allowZoomEvent({ type: 'dblclick', button: 0, target: canvas }, false)).toBe(true);
    expect(allowZoomEvent({ type: 'dblclick', button: 0, metaKey: true, target: canvas }, false)).toBe(false);
    expect(allowZoomEvent({ type: 'dblclick', button: 0, altKey: true, target: canvas }, false)).toBe(false);
  });
});

describe('resetting the view', () => {
  const view = (container: HTMLElement): string =>
    container.querySelector('svg > g')?.getAttribute('transform') ?? '';
  const ids = MODEL.nodes.map((node) => node.id);

  it('goes back to the opening zoom and place on cmd or alt and a double click', () => {
    for (const key of ['metaKey', 'altKey'] as const) {
      const onResetView = vi.fn();
      const container = draw({ onResetView });
      const svg = container.querySelector('svg') as SVGSVGElement;
      const opening = view(container);
      panNetworkGraph(container, 80, -40);
      zoomNetworkGraph(container, 1.4);
      expect(view(container)).not.toBe(opening);

      // A plain double click does not reset.
      svg.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      expect(view(container)).not.toBe(opening);
      expect(onResetView).not.toHaveBeenCalled();

      svg.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, [key]: true }));
      expect(view(container)).toBe(opening);
      expect(onResetView).toHaveBeenCalledTimes(1);
    }
  });

  it('reports leaving the opening view, and not for a slide that counts as the opening one', () => {
    const onChanged = vi.fn();
    const container = draw({ onChanged });
    panNetworkGraph(container, -60, 0, true);
    expect(onChanged).not.toHaveBeenCalled();
    zoomNetworkGraph(container, 1.4);
    expect(onChanged).toHaveBeenLastCalledWith(true);
    // Back to where it opened, without the slide: the list slides it again through `onResetView`.
    resetNetworkGraph(container);
    expect(onChanged).toHaveBeenLastCalledWith(false);
  });

  it('counts a slide after the viewer zoomed as one more change, which closing the list leaves be', () => {
    const onChanged = vi.fn();
    const container = draw({ onChanged });
    const view = () => container.querySelector('svg > g')?.getAttribute('transform');
    zoomNetworkGraph(container, 1 / 1.4);
    expect(onChanged).toHaveBeenLastCalledWith(true);
    // The list slides the zoomed view: still changed, so the reset button stays…
    panNetworkGraph(container, -60, 0, true);
    expect(onChanged).toHaveBeenCalledTimes(1);
    // …and the list closing does not undo the viewer's zoom.
    const slid = view();
    returnNetworkGraphHome(container);
    expect(view()).toBe(slid);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('puts a dragged node back where it opened with the view, and the gesture leaves it be', async () => {
    const onChanged = vi.fn();
    const container = draw({ onChanged });
    const group = nodeNamed(container, ids[2]);
    const area = group.querySelector('.node-drag-area') as Element;
    const opened = group.getAttribute('transform');
    // d3-drag follows the pointer on the event's window, which jsdom will not take in the constructor.
    const mouse = (target: EventTarget, type: string, x: number, y: number): void => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
      Object.defineProperty(event, 'view', { value: window });
      target.dispatchEvent(event);
    };
    mouse(area, 'mousedown', 100, 100);
    mouse(window, 'mousemove', 160, 140);
    mouse(window, 'mousemove', 220, 180);
    expect(onChanged).toHaveBeenLastCalledWith(true);
    // The simulation draws the dragged node on its next ticks.
    await new Promise((resolve) => setTimeout(resolve, 120));
    mouse(window, 'mouseup', 220, 180);
    expect(group.getAttribute('transform')).not.toBe(opened);

    // The gesture resets the view alone: the node stays where it was dragged.
    const dragged = group.getAttribute('transform');
    container.querySelector('svg')?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, metaKey: true }));
    expect(group.getAttribute('transform')).toBe(dragged);
    expect(onChanged).toHaveBeenLastCalledWith(true);

    resetNetworkGraph(container);
    expect(group.getAttribute('transform')).toBe(opened);
    expect(onChanged).toHaveBeenLastCalledWith(false);
  });

  it('keeps the selection through the clicks of the double click', () => {
    const onSelect = vi.fn();
    const container = draw({ activeNodeId: ids[0], onSelect });
    const area = nodeNamed(container, ids[1]).querySelector('.node-drag-area') as Element;
    container.querySelector('svg')?.dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey: true }));
    area.dispatchEvent(new MouseEvent('click', { bubbles: true, altKey: true }));
    expect(onSelect).not.toHaveBeenCalled();
  });
});
