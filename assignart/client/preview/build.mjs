/** Makes one self-contained HTML file: node client/preview/build.mjs <output.html>. Run capture.ts first. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
const root = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2] ?? 'preview.html');
const { output } = await build({ root, configFile: false, logLevel: 'warn', plugins: [react(), tailwindcss()], publicDir: false,
  build: { write: false, target: 'es2022', assetsInlineLimit: 1e7, cssCodeSplit: false, chunkSizeWarningLimit: 9000, rolldownOptions: { input: path.join(root, 'preview/main.tsx'), output: { codeSplitting: false } } } });
let js = output.filter((x) => x.type === 'chunk').map((x) => x.code).join('\n'), css = output.filter((x) => x.fileName.endsWith('.css')).map((x) => String(x.source)).join('\n');
const uri = (f) => `data:image/webp;base64,${readFileSync(path.join(root, 'public/img', f)).toString('base64')}`;
// Image paths are built at run time (`/img/${name}.webp`), so give the page a lookup.
const imgs = Object.fromEntries(readdirSync(path.join(root, 'public/img')).map((f) => [`/img/${f}`, uri(f)]));
const patch = `const IMG=${JSON.stringify(imgs)};for(const[C,p]of[[HTMLImageElement,'src'],[HTMLSourceElement,'srcset'],[HTMLImageElement,'srcset']]){const d=Object.getOwnPropertyDescriptor(C.prototype,p);Object.defineProperty(C.prototype,p,{...d,set(v){d.set.call(this,IMG[v]??v)}})}const sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(k,v){return sa.call(this,k,(k==='src'||k==='srcset'||k==='srcSet')&&IMG[v]||v)};`;
const safe = (s) => s.replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
const html = `<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><title>AssignArt website preview</title>
<meta name="claude:search" content="Clickable preview of the AssignArt website for student assignments, practical files and project reports in Jodhpur. Clean white and black pages in the style of a product launch, with a blue 3D practical file that turns, opens and is written as you scroll. A 3D Jodhpur goes from morning to evening while one order crosses the city. Free guides show how to lay out a practical file, front page and project. Browse the pages and services, place a test order, track sample orders and open the admin dashboard. All orders are samples.">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body><div id="root"><p style="font:600 18px system-ui;padding:40vh 24px;text-align:center;color:#1d1d1f">Opening AssignArt</p></div>
<script>window.force3d=true;${safe(patch)}</script><script type="module">${safe(js)}</script></body></html>`;
writeFileSync(out, html);
console.log(`${out} ${(html.length / 1e6).toFixed(1)} MB`);
