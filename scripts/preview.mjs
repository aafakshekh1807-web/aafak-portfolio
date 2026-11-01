// Tiny static server to preview ./dist locally: npm run build && npm run preview
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.pdf': 'application/pdf', '.svg': 'image/svg+xml', '.txt': 'text/plain' };
const port = process.env.PORT || 4173;
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  let file = join(dist, p), status = 200;
  try { if (!file.startsWith(dist) || !(await stat(file)).isFile()) throw 0; } catch { file = join(dist, '404.html'); status = 404; }
  const buf = await readFile(file);
  const range = req.headers.range;
  if (range && file.endsWith('.mp4')) { const [a, b] = range.replace('bytes=', '').split('-'); const s = +a, e = b ? +b : buf.length - 1; res.writeHead(206, { 'Content-Type': 'video/mp4', 'Content-Range': `bytes ${s}-${e}/${buf.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': e - s + 1 }); return res.end(buf.subarray(s, e + 1)); }
  res.writeHead(status, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' }); res.end(buf);
}).listen(port, () => console.log(`Preview: http://localhost:${port}`));
