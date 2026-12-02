// Motion regression gate: for each story, the frame after the entrance has finished (Motion: normal)
// must be pixel-identical to the static render (Motion: off), and no page errors may occur.
// Usage: node scripts/motion-check.mjs [id-filter ...] [--theme=dark] [--settle=3200]
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const filters = args.filter((a) => !a.startsWith('--'));
const BASE = (opt.base || 'http://localhost:6006').replace(/\/$/, '');
const SETTLE = Number(opt.settle || 3200);
const OUT = new URL('../motion-out/check/', import.meta.url).pathname;
await mkdir(OUT, { recursive: true });

const index = await (await fetch(`${BASE}/index.json`)).json();
const stories = Object.values(index.entries).filter(
  (e) => e.type === 'story' && (!filters.length || filters.some((f) => e.id.includes(f))),
);

// installed Chrome when there is one, else Playwright's own Chromium (npx playwright install chromium)
const browser = await chromium
  .launch({ channel: 'chrome', headless: true })
  .catch(() => chromium.launch({ headless: true }));
const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

const shot = async (id, motion) => {
  const theme = opt.theme ? `;theme:${opt.theme}` : '';
  await page.goto(`${BASE}/iframe.html?id=${id}&viewMode=story&globals=motion:${motion}${theme}`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(motion === 'off' ? 900 : SETTLE + (id.includes('map') ? 4000 : 0));
  // hide the Replay pill: it is not part of the chart
  await page.addStyleTag({ content: '.fd-replay{display:none!important}' });
  return PNG.sync.read(await page.screenshot());
};

let bad = 0;
for (const s of stories) {
  errors.length = 0;
  const a = await shot(s.id, 'off');
  const b = await shot(s.id, 'on');
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0.1 });
  const ok = n === 0 && !errors.length;
  if (!ok) {
    bad++;
    await writeFile(`${OUT}${s.id}.diff.png`, PNG.sync.write(diff));
    await writeFile(`${OUT}${s.id}.on.png`, PNG.sync.write(b));
  }
  console.log(ok ? 'OK  ' : 'FAIL', s.id, n ? `${n}px` : '', errors.length ? `errors: ${[...new Set(errors)].join(' | ')}` : '');
}
console.log(`${stories.length - bad}/${stories.length} settle to the static render`);
await browser.close();
