/**
 * Re-renders client/public/img from the 3D scene. Needs Playwright and ffmpeg on the machine.
 * Start the client first (npm run dev -w client), then: node scripts/render-stills.mjs [name...]
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.STUDIO_URL ?? 'http://localhost:5173/studio.html';
const out = path.resolve(import.meta.dirname, '../client/public/img');
const jobs = [
  ['city-day', '?o=city&p=0', 2000, 1200], ['city-day-m', '?o=city&p=0', 900, 1600], ['city-dusk', '?o=city&p=0.55', 2000, 1200], ['city-dusk-m', '?o=city&p=0.55', 900, 1300],
  ...['files', 'school', 'college', 'clock', 'plane'].map((o) => [`obj-${o}`, `?o=${o}`, 900, 760]),
].filter(([name]) => process.argv.length < 3 || process.argv.includes(name));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(jobs.map(async ([name, query, width, height]) => {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.error(name, e.message));
  await page.goto(base + query); await page.waitForSelector('canvas'); await page.waitForTimeout(6000);
  const png = path.join(out, `${name}.png`);
  await page.screenshot({ path: png, omitBackground: true });
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', '82', path.join(out, `${name}.webp`)]);
  rmSync(png); await page.close();
}));
if (process.argv.length < 3 || process.argv.includes('og')) {
  // Card shown when a link to the site is shared.
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(base.replace('studio.html', ''));
  await page.setContent(`<link rel="stylesheet" href="/src/styles.css?direct"><style>body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative;background:url(/img/city-day.webp) 50% 88%/1500px auto}h1{position:absolute;left:64px;top:52px;margin:0;font-size:112px;line-height:.9;color:#0b1b4d}p{position:absolute;left:68px;top:282px;margin:0;font:600 34px/1.25 'Anek Latin Variable';color:#0b1b4d}</style><h1>Assign<br>Art</h1><p>Smart Assignments<br>for Smart Students.</p>`);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.resolve(out, '../og.jpg'), type: 'jpeg', quality: 84 });
}
await browser.close();
