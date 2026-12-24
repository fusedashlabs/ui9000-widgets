import type { ToothType } from '../lib/types.js';

/**
 * Tooth outlines as SVG path data, in a tooth's own frame: x across the tooth (0 at its middle),
 * y = 0 at the cemento-enamel junction, the crown below it (0…crown) and the roots above it
 * (−root…0). The lower jaw draws the same paths flipped (`scale(1,-1)`).
 */

const f = (n: number): string => (Math.round(n * 100) / 100).toString();

/** Crown outline, CEJ at the top edge, the biting edge at y = c. */
export function crownPath(type: ToothType, w: number, c: number): string {
  switch (type) {
    case 'incisor':
      return [
        `M${f(-0.38 * w)},0`,
        `C${f(-0.46 * w)},${f(0.3 * c)} ${f(-0.52 * w)},${f(0.7 * c)} ${f(-0.47 * w)},${f(0.92 * c)}`,
        `Q${f(-0.44 * w)},${f(c)} ${f(-0.3 * w)},${f(c)}`,
        `L${f(0.3 * w)},${f(c)}`,
        `Q${f(0.44 * w)},${f(c)} ${f(0.47 * w)},${f(0.92 * c)}`,
        `C${f(0.52 * w)},${f(0.7 * c)} ${f(0.46 * w)},${f(0.3 * c)} ${f(0.38 * w)},0`,
        'Z',
      ].join(' ');
    case 'canine':
      return [
        `M${f(-0.4 * w)},0`,
        `C${f(-0.52 * w)},${f(0.35 * c)} ${f(-0.5 * w)},${f(0.7 * c)} ${f(-0.24 * w)},${f(0.88 * c)}`,
        `Q${f(-0.08 * w)},${f(0.98 * c)} 0,${f(c)}`,
        `Q${f(0.08 * w)},${f(0.98 * c)} ${f(0.24 * w)},${f(0.88 * c)}`,
        `C${f(0.5 * w)},${f(0.7 * c)} ${f(0.52 * w)},${f(0.35 * c)} ${f(0.4 * w)},0`,
        'Z',
      ].join(' ');
    case 'premolar':
      return [
        `M${f(-0.4 * w)},0`,
        `C${f(-0.53 * w)},${f(0.4 * c)} ${f(-0.52 * w)},${f(0.78 * c)} ${f(-0.32 * w)},${f(0.93 * c)}`,
        `Q${f(-0.16 * w)},${f(1.03 * c)} 0,${f(0.9 * c)}`,
        `Q${f(0.16 * w)},${f(1.03 * c)} ${f(0.32 * w)},${f(0.93 * c)}`,
        `C${f(0.52 * w)},${f(0.78 * c)} ${f(0.53 * w)},${f(0.4 * c)} ${f(0.4 * w)},0`,
        'Z',
      ].join(' ');
    case 'molar':
    default:
      return [
        `M${f(-0.44 * w)},0`,
        `C${f(-0.53 * w)},${f(0.4 * c)} ${f(-0.53 * w)},${f(0.8 * c)} ${f(-0.42 * w)},${f(0.95 * c)}`,
        `Q${f(-0.31 * w)},${f(1.04 * c)} ${f(-0.17 * w)},${f(0.92 * c)}`,
        `Q${f(0)},${f(1.04 * c)} ${f(0.17 * w)},${f(0.92 * c)}`,
        `Q${f(0.31 * w)},${f(1.04 * c)} ${f(0.42 * w)},${f(0.95 * c)}`,
        `C${f(0.53 * w)},${f(0.8 * c)} ${f(0.53 * w)},${f(0.4 * c)} ${f(0.44 * w)},0`,
        'Z',
      ].join(' ');
  }
}

/** Root outline from the CEJ (y = 0) to the apex (y = −r). Molars show two roots joined by a trunk. */
export function rootPath(type: ToothType, w: number, r: number): string {
  if (type === 'molar') {
    return [
      `M${f(-0.42 * w)},0`,
      `C${f(-0.45 * w)},${f(-0.5 * r)} ${f(-0.38 * w)},${f(-0.98 * r)} ${f(-0.27 * w)},${f(-r)}`,
      `C${f(-0.17 * w)},${f(-r)} ${f(-0.12 * w)},${f(-0.6 * r)} 0,${f(-0.38 * r)}`,
      `C${f(0.12 * w)},${f(-0.6 * r)} ${f(0.17 * w)},${f(-r)} ${f(0.27 * w)},${f(-r)}`,
      `C${f(0.38 * w)},${f(-0.98 * r)} ${f(0.45 * w)},${f(-0.5 * r)} ${f(0.42 * w)},0`,
      'Z',
    ].join(' ');
  }
  const half = (type === 'incisor' ? 0.34 : type === 'canine' ? 0.36 : 0.38) * w;
  return [
    `M${f(-half)},0`,
    `C${f(-half * 1.05)},${f(-0.5 * r)} ${f(-half * 0.45)},${f(-0.96 * r)} 0,${f(-r)}`,
    `C${f(half * 0.45)},${f(-0.96 * r)} ${f(half * 1.05)},${f(-0.5 * r)} ${f(half)},0`,
    'Z',
  ].join(' ');
}

/** An implant fixture in place of the root: a tapered screw with its threads. */
export function implantPaths(w: number, r: number): { body: string; threads: string } {
  const top = 0.3 * w;
  const tip = 0.18 * w;
  const body = [`M${f(-top)},0`, `L${f(-tip)},${f(-0.92 * r)}`, `Q0,${f(-r)} ${f(tip)},${f(-0.92 * r)}`, `L${f(top)},0`, 'Z'].join(
    ' ',
  );
  const threads: string[] = [];
  const count = 6;
  for (let i = 1; i <= count; i += 1) {
    const y = (-0.9 * r * i) / (count + 0.5);
    const half = top + ((tip - top) * i) / (count + 0.5);
    threads.push(`M${f(-half - 0.05 * w)},${f(y)} L${f(half + 0.05 * w)},${f(y - 0.06 * r)}`);
  }
  return { body, threads: threads.join(' ') };
}

/** Occlusal (biting surface) outline, centred on 0,0: w across the arch, d front to back. */
export function occlusalPath(type: ToothType, w: number, d: number): string {
  const a = w / 2;
  const b = d / 2;
  switch (type) {
    case 'incisor':
      return ellipse(a, b * 0.7);
    case 'canine':
      return [
        `M${f(-a)},0`,
        `Q${f(-a * 0.8)},${f(-b * 0.9)} 0,${f(-b)}`,
        `Q${f(a * 0.8)},${f(-b * 0.9)} ${f(a)},0`,
        `Q${f(a * 0.8)},${f(b * 0.9)} 0,${f(b)}`,
        `Q${f(-a * 0.8)},${f(b * 0.9)} ${f(-a)},0`,
        'Z',
      ].join(' ');
    case 'premolar':
      return ellipse(a * 0.92, b);
    case 'molar':
    default: {
      const rx = a * 0.35;
      return [
        `M${f(-a + rx)},${f(-b)}`,
        `L${f(a - rx)},${f(-b)}`,
        `Q${f(a)},${f(-b)} ${f(a)},${f(-b + rx)}`,
        `L${f(a)},${f(b - rx)}`,
        `Q${f(a)},${f(b)} ${f(a - rx)},${f(b)}`,
        `L${f(-a + rx)},${f(b)}`,
        `Q${f(-a)},${f(b)} ${f(-a)},${f(b - rx)}`,
        `L${f(-a)},${f(-b + rx)}`,
        `Q${f(-a)},${f(-b)} ${f(-a + rx)},${f(-b)}`,
        'Z',
      ].join(' ');
    }
  }
}

/** Grooves on the biting surface: a cross on molars, a line on premolars, nothing on front teeth. */
export function fissurePath(type: ToothType, w: number, d: number): string {
  const a = w / 2;
  const b = d / 2;
  if (type === 'molar') {
    return `M${f(-a * 0.55)},${f(-b * 0.1)} Q0,${f(b * 0.25)} ${f(a * 0.55)},${f(-b * 0.1)} M${f(-a * 0.05)},${f(-b * 0.6)} Q${f(a * 0.1)},0 ${f(-a * 0.05)},${f(b * 0.6)}`;
  }
  if (type === 'premolar') return `M${f(-a * 0.5)},0 Q0,${f(b * 0.18)} ${f(a * 0.5)},0`;
  return '';
}

function ellipse(a: number, b: number): string {
  return `M${f(-a)},0 A${f(a)},${f(b)} 0 1,0 ${f(a)},0 A${f(a)},${f(b)} 0 1,0 ${f(-a)},0 Z`;
}
