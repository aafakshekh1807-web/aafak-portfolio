/**
 * Re-renders client/public/img from the 3D scene. Needs Playwright and ffmpeg on the machine.
 * Start the client first (npm run dev -w client), then: node scripts/render-stills.mjs [name...]
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.env.STUDIO_URL ?? 'http://localhost:5173/studio.html';
const out = path.resolve(import.meta.dirname, '../client/public/img');
const film = (p) => `?o=film&p=${p}`;
const jobs = [
  ['film-hero', film(0), 1800, 1000], ['film-hero-m', film(0), 840, 1600], ['film-apart', film(0.38), 1500, 900], ['film-write', film(0.7), 1500, 900], ['film-done', film(1), 1500, 900],
  ...['practical-file', 'assignment', 'homework', 'project-file', 'project-report', 'other'].map((o) => [`file-${o}`, `?o=${o}`, 900, 1000]),
  ...[0.5, 1.75, 2.42, 3.84].map((p, i) => [`city-${i}`, `?o=city&p=${p}`, 1600, 800]),
  ...[4.6, 5.4, 2.9, 5.2].map((p, i) => [`perk-${i}`, `?o=perk&k=${i}&p=${p}`, 900, 700]),
  ['files', '?o=group', 1800, 680], ['head-school', '?o=group&set=school', 1800, 680], ['head-college', '?o=group&set=college', 1800, 680],
].filter(([name]) => process.argv.length < 3 || process.argv.includes(name));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(jobs.map(async ([name, query, width, height]) => {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.error(name, e.message));
  await page.goto(base + query); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60_000 }); await page.waitForTimeout(1200);
  const png = path.join(out, `${name}.png`);
  await page.screenshot({ path: png, omitBackground: true });
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-quality', '82', path.join(out, `${name}.webp`)]);
  rmSync(png); await page.close();
}));
if (process.argv.length < 3 || process.argv.includes('og')) {
  // Cards shown when a link is shared on WhatsApp and elsewhere: one for the site and one for each service.
  const css = 'body{margin:0;width:1200px;height:630px;overflow:hidden;position:relative}h1{margin:0;letter-spacing:-.05em;line-height:1}img{position:absolute}';
  const card = async (file, html) => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(base.replace('studio.html', 'robots.txt')); await page.setContent(`<link rel="stylesheet" href="/src/styles.css?direct"><style>${css}</style>${html}`); await page.waitForTimeout(2000);
    await page.screenshot({ path: path.resolve(out, `../${file}.jpg`), type: 'jpeg', quality: 84 }); await page.close();
  };
  await card('og', '<body style="background:#f5f5f7;text-align:center"><h1 style="padding-top:62px;font-size:96px">AssignArt</h1><p style="margin:16px 0 0;font-size:32px;color:#636368">Smart Assignments for Smart Students.</p><img src="/img/files.webp" style="left:50%;bottom:-20px;width:1050px;transform:translateX(-50%)">');
  const logo = readFileSync(path.resolve(out, '../favicon.svg'), 'utf8');
  await Promise.all([['practical-file', 'Practical files', '#bcd2ff'], ['assignment', 'Assignments', '#d3d6df'], ['homework', 'Homework', '#ffdc8a'], ['project-file', 'Project files', '#aee3cf'], ['project-report', 'Project reports', '#f3c3cd']].map(([slug, name, tint]) => card(`og-${slug}`, `<body style="background:linear-gradient(120deg,#fff,${tint} 75%)"><div style="position:absolute;left:70px;top:64px;display:flex;align-items:center;gap:16px;font-size:38px;font-weight:600;letter-spacing:-.035em"><span style="width:58px;display:block">${logo}</span>AssignArt</div><h1 style="position:absolute;left:66px;bottom:138px;width:600px;font-size:112px">${name}</h1><p style="position:absolute;left:72px;bottom:66px;margin:0;font-size:34px">Made in Jodhpur, Rajasthan</p><img src="/img/file-${slug}.webp" style="right:10px;top:-10px;height:680px">`)));
}
if (process.argv.length < 3 || process.argv.includes('icons')) {
  const svg = readFileSync(path.resolve(out, '../favicon.svg'), 'utf8');
  for (const size of [180, 512]) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body{margin:0;background:#1a4fe0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
    await page.screenshot({ path: path.resolve(out, `../icon-${size}.png`) });
  }
}
await browser.close();
