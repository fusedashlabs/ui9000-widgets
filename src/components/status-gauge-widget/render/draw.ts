/* global KeyframeAnimationOptions */
import { select, type Selection } from 'd3-selection';
import { arc as arcShape } from 'd3-shape';

import { bezier } from '../../../motion/engine.js';
import { DUR, EASE, motionSettings, PHASE } from '../../../motion/tokens.js';
import { formatStatusNumber, type StatusGaugeItem } from '../lib/index.js';

/**
 * The dial's entrance (ms). It arrives with its card, the needle resting at zero; then the needle
 * swings to the reading and settles, the coloured band pours in behind it and the reading counts up.
 */
export const GAUGE_MOTION = {
  start: 340,
  /** How long the band's leading edge takes from zero to the reading. */
  fill: 780,
  needle: 1250,
  count: 1150,
} as const;

const easeInOut = bezier(0.65, 0, 0.35, 1);

function inverse(ease: (t: number) => number, y: number): number {
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 30; k += 1) {
    const mid = (lo + hi) / 2;
    if (ease(mid) < y) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * Sweep tags for the value band. The engine's sweep turns a full circle (ease in-out) from \`start\`;
 * starting it in the empty lower half makes its leading edge enter at zero (nine o'clock) and
 * decelerate onto the reading exactly as the sweep ends, in step with the needle.
 */
function bandSweep(ratio: number, radius: number): Record<string, string> {
  const r = Math.max(0.01, Math.min(1, ratio));
  const enter = inverse(easeInOut, 1 - r / 2);
  const duration = GAUGE_MOTION.fill / (1 - enter);
  const delay = GAUGE_MOTION.start - enter * duration;
  return {
    'data-m': 'sweep',
    'data-m-slot': '0',
    'data-m-cx': '0',
    'data-m-cy': '0',
    'data-m-r': String(Math.ceil(radius + 2)),
    'data-m-start': (180 * r - 180).toFixed(2),
    'data-m-d': (delay - PHASE.marks).toFixed(1),
    'data-m-dur': duration.toFixed(1),
  };
}

/** d3 arc: 0 is 12 o'clock, clockwise. Semicircle runs 9 o'clock → 3 o'clock. */
const START = -Math.PI / 2;
const SWEEP = Math.PI;

/** Green at 0% through yellow and orange to red at 100%, across the full semicircle. */
const BAND: Array<[string, string]> = [
  ['0%', '#2cd37b'],
  ['18%', '#7dde80'],
  ['40%', '#e4ee78'],
  ['58%', '#ffd15a'],
  ['74%', '#ff9a3c'],
  ['88%', '#ff6a38'],
  ['100%', '#ff3b5c'],
];

function polar(angle: number, radius: number): [number, number] {
  return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
}

function at(t: number): number {
  return START + t * SWEEP;
}

function radial(angle: number, r0: number, r1: number): string {
  const [x0, y0] = polar(angle, r0);
  const [x1, y1] = polar(angle, r1);
  return `M${x0},${y0} L${x1},${y1}`;
}

/**
 * Semicircular dial.
 * Slightly rounded band, green→red fill to the value, a hairline every 2%
 * across 70% of the thickness, a short tick every 20%, an outer arc with
 * dots at 25/50/75, and a straight value cut that sticks out of the band.
 */
export function drawStatusGauge(
  root: HTMLElement,
  gauge: StatusGaugeItem,
  gradientId: string,
  /** The reading before a data change: the needle and band swing on from there. */
  from?: number,
): void {
  const width = Math.max(root.clientWidth, 160);
  const height = Math.max(root.clientHeight, 120);
  const dotR = 4.5;
  const railGap = 16;
  const marginX = dotR + 3;
  const marginTop = dotR + 4;
  const outer = Math.max(
    36,
    Math.min(width / 2 - marginX - railGap, height - marginTop - 8 - railGap),
  );
  const thickness = Math.max(16, Math.min(30, outer * 0.32));
  const inner = Math.max(12, outer - thickness);
  const cx = width / 2;
  const cy = marginTop + railGap + outer;
  const valueAngle = at(gauge.ratio);

  const corner = Math.max(3, Math.min(6, thickness * 0.2));
  const band = arcShape<{ startAngle: number; endAngle: number }>()
    .innerRadius(inner)
    .outerRadius(outer)
    .cornerRadius(corner)
    .startAngle((d) => d.startAngle)
    .endAngle((d) => d.endAngle);
  const sharp = arcShape<{ startAngle: number; endAngle: number }>()
    .innerRadius(inner)
    .outerRadius(outer)
    .cornerRadius(0)
    .startAngle((d) => d.startAngle)
    .endAngle((d) => d.endAngle);

  const rail = arcShape<{ startAngle: number; endAngle: number }>()
    .innerRadius(outer + railGap)
    .outerRadius(outer + railGap)
    .startAngle((d) => d.startAngle)
    .endAngle((d) => d.endAngle);

  const host = select(root);
  host.selectAll('*').remove();

  const svg = host
    .append('svg')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('width', width)
    .attr('height', height)
    .attr('role', 'img')
    .attr('aria-label', `${gauge.label} ${formatStatusNumber(gauge.value)}${gauge.unit}`);

  const defs = svg.append('defs');
  const fillGrad = defs
    .append('linearGradient')
    .attr('id', `${gradientId}-fill`)
    .attr('gradientUnits', 'userSpaceOnUse')
    .attr('x1', -outer)
    .attr('x2', outer)
    .attr('y1', 0)
    .attr('y2', 0);
  for (const [offset, color] of BAND) {
    fillGrad.append('stop').attr('offset', offset).attr('stop-color', color);
  }
  const railGrad = defs
    .append('linearGradient')
    .attr('id', `${gradientId}-rail`)
    .attr('gradientUnits', 'userSpaceOnUse')
    .attr('x1', -(outer + railGap))
    .attr('x2', outer + railGap)
    .attr('y1', 0)
    .attr('y2', 0);
  for (const [offset, color] of BAND) {
    railGrad.append('stop').attr('offset', offset).attr('stop-color', color);
  }
  const full = { startAngle: START, endAngle: START + SWEEP };
  defs
    .append('clipPath')
    .attr('id', `${gradientId}-band`)
    .append('path')
    .attr('d', band(full) ?? '');

  const g = svg.append('g').attr('transform', `translate(${cx},${cy})`);

  g.append('path')
    .attr('class', 'gauge-track')
    .attr('d', band(full) ?? '')
    .attr('fill', 'var(--sg-gauge-rest, #e5e7eb)');

  const swingFrom = from != null && Math.abs(from - gauge.ratio) > 0.002 ? Math.max(0, Math.min(1, from)) : null;
  let valuePath: SVGPathElement | null = null;
  if (gauge.ratio > 0.004 || (swingFrom != null && swingFrom > 0.004)) {
    const value = g.append('path')
      .attr('class', 'gauge-value')
      .attr('clip-path', `url(#${gradientId}-band)`)
      .attr('d', sharp({ startAngle: START, endAngle: valueAngle }) ?? '')
      .attr('fill', `url(#${gradientId}-fill)`);
    if (gauge.ratio > 0.004) {
      for (const [name, v] of Object.entries(bandSweep(gauge.ratio, outer))) value.attr(name, v);
    }
    valuePath = value.node();
  }

  // the cut and the arrow swing in together from zero and settle on the reading
  const swing = (sel: Selection<SVGPathElement, unknown, null, undefined>) =>
    sel
      .attr('data-m', 'needle')
      .attr('data-m-slot', 0)
      .attr('data-m-cx', 0)
      .attr('data-m-cy', 0)
      .attr('data-m-from', (-gauge.ratio * 180).toFixed(2))
      .attr('data-m-d', GAUGE_MOTION.start - PHASE.marks)
      .attr('data-m-dur', GAUGE_MOTION.needle);

  const hairPad = thickness * 0.15;
  const hairs = g.append('g').attr('clip-path', `url(#${gradientId}-band)`);
  for (let step = 1; step < 50; step += 1) {
    const t = step / 50;
    if (Math.abs(t - gauge.ratio) < 0.01) continue;
    hairs.append('path')
      .attr('class', 'gauge-hair')
      .attr('d', radial(at(t), inner + hairPad, outer - hairPad))
      .attr('fill', 'none')
      .attr('stroke', 'var(--sg-hair, rgba(255,255,255,0.34))')
      .attr('stroke-width', 1.15)
      .attr('stroke-linecap', 'butt');
  }

  const stick = 2;
  g.append('path')
    .call(swing)
    .attr('class', 'gauge-cut')
    .attr('d', radial(valueAngle, inner - stick, outer + stick))
    .attr('fill', 'none')
    .attr('stroke', 'var(--sg-cut, #b7bdc6)')
    .attr('stroke-width', Math.max(3, thickness * 0.14))
    .attr('stroke-linecap', 'butt');

  for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    g.append('path')
      .attr('class', 'gauge-major')
      .attr('d', radial(at(t), outer + 3, outer + 9))
      .attr('fill', 'none')
      .attr('stroke', 'var(--sg-scale, #c5cad3)')
      .attr('stroke-width', 1.5)
      .attr('stroke-linecap', 'butt');
  }

  const railR = outer + railGap;
  g.append('path')
    .attr('class', 'gauge-rail')
    .attr('d', rail(full) ?? '')
    .attr('fill', 'none')
    .attr('stroke', `url(#${gradientId}-rail)`)
    .attr('stroke-width', 2)
    .attr('stroke-linecap', 'round');

  for (const t of [0.25, 0.5, 0.75]) {
    const [x, y] = polar(at(t), railR);
    g.append('circle')
      .attr('class', 'gauge-bead')
      .attr('cx', x)
      .attr('cy', y)
      .attr('r', dotR)
      .attr('fill', 'var(--sg-bead-ring, #3a342c)');
    g.append('circle')
      .attr('class', 'gauge-bead')
      .attr('cx', x)
      .attr('cy', y)
      .attr('r', dotR * 0.62)
      .attr('fill', '#dfa13e');
  }

  const arrowLen = Math.max(8, thickness * 0.42);
  const arrowHalf = Math.max(4, thickness * 0.18);
  const [apexX, apexY] = polar(valueAngle, inner - stick);
  const [baseX, baseY] = polar(valueAngle, inner - stick - arrowLen);
  const px = Math.cos(valueAngle) * arrowHalf;
  const py = Math.sin(valueAngle) * arrowHalf;
  g.append('path')
    .call(swing)
    .attr('class', 'gauge-needle')
    .attr('d', `M${apexX},${apexY} L${baseX + px},${baseY + py} L${baseX - px},${baseY - py} Z`)
    .attr('fill', 'var(--sg-cut, #b7bdc6)')
    .attr('stroke', 'var(--sg-cut, #b7bdc6)')
    .attr('stroke-width', 0.6)
    .attr('stroke-linejoin', 'round');

  if (swingFrom != null) {
    swingOnUpdate(
      g.node()!,
      valuePath,
      swingFrom,
      gauge.ratio,
      outer,
      sharp({ startAngle: START, endAngle: at(Math.max(swingFrom, gauge.ratio)) }) ?? '',
      gauge.ratio > 0.004 ? sharp({ startAngle: START, endAngle: valueAngle }) ?? '' : null,
    );
  }

  const reading = formatStatusNumber(gauge.value);
  const fontSize = Math.max(22, Math.min(40, outer * 0.34));
  const text = g
    .append('text')
    .attr('text-anchor', 'middle')
    .attr('dominant-baseline', 'middle')
    .attr('y', -inner * 0.36)
    .attr('fill', 'var(--sg-text, #21262e)')
    .attr('font-size', fontSize)
    // the reading counts up while the needle travels (it is the first figure in the card)
    .attr('data-m', 'value')
    .attr('data-m-slot', 0)
    .attr('data-m-d', GAUGE_MOTION.start)
    .attr('data-m-dur', GAUGE_MOTION.count)
    .attr('data-m-key', 'gauge');
  if (!gauge.unit || gauge.unit === '%') {
    text.text(gauge.unit === '%' ? `${reading}%` : reading);
  } else {
    text.append('tspan').text(reading);
    text
      .append('tspan')
      .text(` ${gauge.unit}`)
      .attr('font-size', Math.max(14, fontSize * 0.42))
      .attr('font-weight', 500)
      .attr('fill', 'var(--sg-muted, #6c7584)');
  }
}

/**
 * A data change: the needle swings from the old reading to the new one and settles, and the band's
 * edge travels with it (the band is drawn to the larger of the two readings and masked to the
 * needle while it moves). When the swing ends the dial is exactly its static drawing again.
 */
function swingOnUpdate(
  g: SVGGElement,
  band: SVGPathElement | null,
  from: number,
  to: number,
  radius: number,
  wideBand: string,
  finalBand: string | null,
): void {
  const { enabled, speed } = motionSettings();
  if (!enabled) return;
  const duration = DUR.update * 1.5 * speed;
  const timing: KeyframeAnimationOptions = { duration, easing: EASE.settle };
  g.querySelectorAll('.gauge-cut, .gauge-needle').forEach((el) =>
    el.animate(
      [
        { transform: `rotate(${((from - to) * 180).toFixed(2)}deg)`, transformBox: 'view-box', transformOrigin: '0px 0px' },
        { transform: 'rotate(0deg)', transformBox: 'view-box', transformOrigin: '0px 0px' },
      ],
      timing,
    ),
  );
  if (!band) return;
  // a ring mask whose dash runs from nine o'clock to the needle, eased exactly like the needle
  const id = `${g.ownerSVGElement?.querySelector('linearGradient')?.id ?? 'gauge'}-swing`;
  const mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
  mask.setAttribute('id', id);
  mask.setAttribute('maskUnits', 'userSpaceOnUse');
  const R = Math.ceil(radius + 4);
  mask.setAttribute('x', String(-R));
  mask.setAttribute('y', String(-R));
  mask.setAttribute('width', String(2 * R));
  mask.setAttribute('height', String(2 * R));
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  ring.setAttribute('r', String(R / 2));
  ring.setAttribute('fill', 'none');
  ring.setAttribute('stroke', '#fff');
  ring.setAttribute('stroke-width', String(R));
  ring.setAttribute('pathLength', '100');
  ring.setAttribute('transform', 'rotate(180)');
  mask.appendChild(ring);
  g.insertBefore(mask, band);
  band.setAttribute('d', wideBand);
  band.setAttribute('mask', `url(#${id})`);
  const restore = () => {
    if (!band.isConnected) return;
    band.removeAttribute('mask');
    mask.remove();
    if (finalBand == null) band.remove();
    else band.setAttribute('d', finalBand);
  };
  const a = ring.animate(
    [{ strokeDasharray: `${(from * 50).toFixed(3)} 100` }, { strokeDasharray: `${(to * 50).toFixed(3)} 100` }],
    { ...timing, fill: 'forwards' },
  );
  void a.finished.then(restore, restore);
}
