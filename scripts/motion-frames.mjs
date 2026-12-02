// Filmstrip of a story's motion: loads it with Motion = slow ×4 and screenshots the canvas at the given
// (normal-speed) moments, then lays the frames out in one image.
// Usage: node scripts/motion-frames.mjs <story-id> [--times=0,150,300,500,800,1200,2000] [--theme=dark]
//        [--out=motion-out] [--action=replay|update:<arg>=<value>]
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const args = process.argv.slice(2);
const opt = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split(/=(.*)/s).slice(0, 2)));
const [id] = args.filter((a) => !a.startsWith('--'));
const BASE = (opt.base || 'http://localhost:6006').replace(/\/$/, '');
const SLOW = 4;
const times = (opt.times || '0,150,300,450,650,900,1300,2200').split(',').map(Number);
const OUT = new URL(`../${opt.out || 'motion-out'}/`, import.meta.url).pathname;
await mkdir(OUT, { recursive: true });

// installed Chrome when there is one, else Playwright's own Chromium (npx playwright install chromium)
const browser = await chromium
  .launch({ channel: 'chrome', headless: true })
  .catch(() => chromium.launch({ headless: true }));
const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
const globals = [`motion:slow`, opt.theme ? `theme:${opt.theme}` : null].filter(Boolean).join(';');
await page.goto(`${BASE}/iframe.html?id=${id}&viewMode=story&globals=${globals}`, { waitUntil: 'load' });
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});

let t0;
if (opt.action) {
  // let the entrance finish, then trigger the action and film that instead
  await page.waitForTimeout(2600 * SLOW);
  if (opt.action === 'replay') {
    t0 = Date.now();
    await page.evaluate(() => window.dispatchEvent(new Event('fd-motion-replay')));
  } else if (opt.action.startsWith('update:')) {
    const [k, v] = opt.action.slice(7).split('=');
    t0 = Date.now();
    await page.evaluate(([key, value]) => {
      const el = [...document.querySelectorAll('#storybook-root *')].find((e) => e.tagName.toLowerCase().startsWith('ui9000-'));
      el.setAttribute(key, value);
    }, [k, v]);
  }
} else {
  // the entrance starts on the first draw, a frame or two after load
  t0 = Date.now();
}

const shots = [];
for (const t of times) {
  const wait = t0 + t * SLOW - Date.now();
  if (wait > 0) await page.waitForTimeout(wait);
  const file = `${OUT}${id}${opt.action ? '-' + opt.action.replace(/[^a-z0-9]+/gi, '_') : ''}-${t}.png`;
  await page.screenshot({ path: file });
  shots.push({ t, file });
}
if (errors.length) console.log('page errors:', errors.join(' | '));

// filmstrip
const cells = await Promise.all(
  shots.map(async ({ t, file }) => `<figure><img src="data:image/png;base64,${(await readFile(file)).toString('base64')}"><figcaption>${t} ms</figcaption></figure>`),
);
const sheet = await browser.newPage({ viewport: { width: 1800, height: 900 } });
await sheet.setContent(`<style>body{margin:0;padding:10px;background:#cfd3da;font:12px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}figure{margin:0;background:#fff;padding:4px;border-radius:6px}img{width:100%;display:block}figcaption{padding:3px 2px 0;color:#333}</style><main>${cells.join('')}</main>`);
const sheetPath = `${OUT}${id}${opt.action ? '-' + opt.action.replace(/[^a-z0-9]+/gi, '_') : ''}-strip.png`;
await sheet.screenshot({ path: sheetPath, fullPage: true });
console.log(sheetPath);
await browser.close();
