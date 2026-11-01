// Zero-dependency production build + SEO generator + validator.  Output: ./dist (Cloudflare Pages output directory)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const fail = [], warn = [];
const log = (...a) => console.log(...a);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(root, 'public'), dist, { recursive: true });
let html = readFileSync(join(root, 'src', 'index.html'), 'utf8');

// ---- 1. Single source of truth: the D block in src/index.html -------------------------------------------------
const i0 = html.indexOf('const D='), i1 = html.indexOf('const MAN=');
let D;
try { D = new Function('return ' + html.slice(i0 + 8, i1).trim().replace(/;\s*$/, ''))(); } catch (e) { fail.push('Cannot parse the D config block: ' + e.message); D = {}; }

// ---- 2. Site URL (never invented) -------------------------------------------------------------------------------
const cfg = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
let site = (process.env.SITE_URL || cfg.siteUrl || '').trim().replace(/\/+$/, '');
if (site && (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/i.test(site) || /localhost|example\.|placeholder|your-?domain|\.invalid|\.test$/i.test(site))) { fail.push(`SITE_URL "${site}" is not a valid production https origin`); site = ''; }
if (!site) warn.push('SITE_URL is not set → canonical, og:url, og:image, twitter:image and sitemap.xml are skipped (no domain is invented). Set SITE_URL in Cloudflare Pages or site.config.json.');

// ---- 3. Contact config validation ---------------------------------------------------------------------------------
if (!/^\d{8,15}$/.test(D.whatsapp || '')) fail.push('D.whatsapp must be digits only in international format');
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(D.email || '')) fail.push('D.email is missing or invalid');
const linkedin = (D.links || []).find(l => /linkedin\.com/.test(l[1]))?.[1];
if (!linkedin) fail.push('LinkedIn link missing from D.links');

// ---- 4. JSON-LD (verified facts only) ------------------------------------------------------------------------------
const u = p => site ? `${site}/${p}` : null;
const personId = (site ? site + '/' : '') + '#person';
const person = { '@type': 'Person', '@id': personId, name: 'Aafak Shekh', jobTitle: 'AI-Assisted Video Editor', description: 'AI-assisted video editor and digital creative based in Jodhpur, Rajasthan, India, creating SaaS product videos, promotional ads, motion graphics and premium short-form content.', email: D.email, address: { '@type': 'PostalAddress', addressLocality: 'Jodhpur', addressRegion: 'Rajasthan', addressCountry: 'IN' }, sameAs: [linkedin], worksFor: { '@type': 'Organization', name: 'The Abhyas' }, knowsAbout: D.skills || [] };
if (site) { person.url = site + '/'; person.image = u('og-image.jpg'); }
const graph = [person];
graph.push({ '@type': 'ProfilePage', '@id': (site ? site + '/' : '') + '#profile', name: 'Aafak Shekh | AI Video Editor & Creative Portfolio', mainEntity: { '@id': personId }, inLanguage: 'en', dateModified: new Date().toISOString().slice(0, 10), ...(site ? { url: site + '/' } : {}) });
if (site) graph.push({ '@type': 'WebSite', '@id': site + '/#website', url: site + '/', name: 'Aafak Shekh', inLanguage: 'en', publisher: { '@id': personId } });
(D.reels || []).forEach((r, i) => graph.push({ '@type': 'CreativeWork', '@id': (site ? site + '/' : '') + '#work-' + (i + 1), name: r.n, description: r.d, keywords: (r.ch || []).join(', '), genre: r.c, editor: { '@id': personId }, isPartOf: { '@id': (site ? site + '/' : '') + '#profile' }, ...(site ? { thumbnailUrl: u(r.poster) } : {}) }));
const jsonld = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });

// ---- 5. Head injection ------------------------------------------------------------------------------------------------
const alt = 'Aafak Shekh — AI-assisted video editor and creative portfolio, Jodhpur, India';
let inject = '';
if (site) inject += `<link rel="canonical" href="${site}/"><meta property="og:url" content="${site}/"><meta property="og:image" content="${u('og-image.jpg')}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(alt)}"><meta name="twitter:image" content="${u('og-image.jpg')}"><meta name="twitter:image:alt" content="${esc(alt)}">\n`;
inject += `<script type="application/ld+json">${jsonld.replace(/</g, '\\u003c')}</script>`;
html = html.replace('<!--SEO:INJECT-->', inject);

// ---- 6. Crawlable no-JS fallback (generated from the same data) ---------------------------------------------------------
const li = a => '<ul>' + a.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
const ns = `<noscript><style>#pre,#back,#front,#cv,#hud,#prog,#dot,#ring,main,#lb,#toast{display:none!important}body{overflow:auto}.ns{max-width:760px;margin:0 auto;padding:7vh 6vw;font:16px/1.55 'Inter Tight',system-ui,sans-serif;color:#0d0d0d}.ns .nh{font:700 clamp(40px,10vw,84px)/.95 Anton,Impact,sans-serif;text-transform:uppercase;color:#ff1f1f;margin:0 0 14px}.ns h2{font-size:22px;margin:28px 0 8px}.ns a{color:#ff1f1f}</style><div class="ns"><p class="nh">Aafak Shekh</p><p>AI-assisted video editor and digital creative based in Jodhpur, Rajasthan, India — SaaS product videos, promotional ads, motion graphics and premium short-form content.</p>${D.services ? '<h2>Services</h2>' + li(D.services.map(s => `${s.name} (${s.billing})`)) : ''}<h2>Skills</h2>${li(D.skills || [])}<h2>Contact</h2><p>WhatsApp: <a href="https://wa.me/${D.whatsapp}">+${D.whatsapp}</a><br>Email: <a href="mailto:${D.email}">${D.email}</a><br>LinkedIn: <a href="${linkedin}">${linkedin}</a></p><p>Enable JavaScript to view the full cinematic portfolio.</p></div></noscript>`;
html = html.replace('<!--NOSCRIPT-->', ns);
writeFileSync(join(dist, 'index.html'), html);

// ---- 7. robots.txt + sitemap.xml -----------------------------------------------------------------------------------------
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n` + (site ? `\nSitemap: ${site}/sitemap.xml\n` : ''));
if (site) writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${site}/</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n  </url>\n</urlset>\n`);

// ---- 8. SEO validation of the generated page -----------------------------------------------------------------------------------
const stat = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
const title = (stat.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
const desc = (stat.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
if (title.replace(/&amp;/g, '&').length < 20 || title.length > 70) fail.push(`<title> length ${title.length} out of range`);
if (desc.length < 70 || desc.length > 170) fail.push(`meta description length ${desc.length} out of range`);
if (/noindex|nofollow/i.test((stat.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || '')) fail.push('Accidental noindex/nofollow on the main page');
if (!/<meta name="robots"/.test(stat)) fail.push('meta robots missing');
const h = [...stat.matchAll(/<h([1-6])[\s>]/g)].map(m => +m[1]);
if (h.filter(x => x === 1).length !== 1) fail.push(`Expected exactly one <h1>, found ${h.filter(x => x === 1).length}`);
h.reduce((p, c) => { if (c - p > 1) fail.push(`Heading level jumps h${p} → h${c}`); return c; }, 0);
for (const m of stat.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) fail.push('<img> without alt: ' + m[0].slice(0, 60));
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
for (const m of stat.matchAll(/href="#([^"]+)"/g)) if (!ids.has(m[1])) fail.push('Broken in-page link #' + m[1]);
const sid = (html.match(/const SID=\[([^\]]*)\]/) || [])[1] || '';
for (const m of sid.matchAll(/"([^"]+)"/g)) if (!ids.has(m[1])) fail.push('Nav target id missing: #' + m[1]);
const ldm = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
if (ldm.length !== 1) fail.push('Expected exactly one JSON-LD block, found ' + ldm.length);
try { const ld = JSON.parse(ldm[0][1]); const gi = ld['@graph'].map(g => g['@id']); if (new Set(gi).size !== gi.length) fail.push('Duplicate @id in JSON-LD'); if (!ld['@graph'].some(g => g['@type'] === 'Person' && g.email === D.email && g.sameAs.includes(linkedin))) fail.push('JSON-LD Person is missing verified email/LinkedIn'); } catch (e) { fail.push('JSON-LD is not valid JSON: ' + e.message); }
if (site) { if (!/<link rel="canonical" href="[^"]+\/">/.test(stat)) fail.push('canonical missing'); }
if (/TODO|YOUR_NUMBER|WHATSAPP_NUMBER|aafakvisuals/.test(html)) fail.push('Placeholder or old contact text still present');

// ---- 9. Asset + secret + size checks ---------------------------------------------------------------------------------------------
const need = new Set(['favicon.svg', 'resume.pdf', '404.html', 'og-image.jpg', 'robots.txt', 'frames/manifest.json']);
if (site) need.add('sitemap.xml');
for (const m of html.matchAll(/(?:src|poster):"(reels\/[^"]+)"/g)) need.add(m[1]);
const man = JSON.parse(readFileSync(join(dist, 'frames/manifest.json'), 'utf8'));
man.shots.forEach((s, si) => { for (let k = 0; k < s.n; k++) need.add(`frames/s${si}_${String(k).padStart(3, '0')}.webp`); });
for (const f of need) if (!existsSync(join(dist, f))) fail.push('Missing asset: ' + f);
const pats = [/AKIA[0-9A-Z]{16}/, /sk-[A-Za-z0-9]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /api[_-]?key\s*[:=]\s*["'][^"']{8,}/i, /secret\s*[:=]\s*["'][^"']{8,}/i, /(password|passwd)\s*[:=]\s*["'][^"']{4,}/i, /ghp_[A-Za-z0-9]{30,}/];
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
let hits = 0;
for (const f of walk(dist)) if (['.html', '.json', '.svg', '.txt', '.xml'].includes(extname(f)) || f.endsWith('_headers')) { if (pats.some(p => p.test(readFileSync(f, 'utf8')))) { hits++; fail.push('Possible secret in ' + f); } }
const files = walk(dist), total = files.reduce((a, f) => a + statSync(f).size, 0);
for (const f of files) if (statSync(f).size > 25 * 1024 * 1024) fail.push('File over Cloudflare Pages 25 MiB limit: ' + f);

log('WhatsApp  :', `https://wa.me/${D.whatsapp}`);
log('Email     :', `mailto:${D.email}`);
log('Site URL  :', site || '(not set)');
log('Title     :', title.replace(/&amp;/g, '&'));
log('Headings  :', 'h' + h.join(' h'));
log('JSON-LD   :', JSON.parse(ldm[0][1])['@graph'].map(g => g['@type']).join(', '));
log('Sitemap   :', site ? 'sitemap.xml generated' : 'skipped (no SITE_URL)', '| robots.txt generated');
log('Assets    :', need.size, 'referenced files checked | secrets:', hits || 'none');
log('Output    : dist/ —', files.length, 'files,', (total / 1048576).toFixed(1), 'MB');
warn.forEach(w => log('WARNING   :', w));
if (fail.length) { console.error('\nBUILD FAILED:\n - ' + fail.join('\n - ')); process.exit(1); }
log('\nBuild OK');
