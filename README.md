# Aafak Shekh — Portfolio (static site)

Plain static site: no framework, no runtime dependencies, no environment variables, no secrets.

```
src/index.html     the whole site (HTML + CSS + JS). Edit content in the `const D={...}` block at the top of the script
public/            copied as-is into dist/ (frames, reels, resume.pdf, favicon, 404.html, _headers, robots.txt)
scripts/build.mjs  validates + builds ./dist   (npm run build)
scripts/preview.mjs local preview server       (npm run preview → http://localhost:4173)
```

## Where to edit
| What | Where |
|---|---|
| WhatsApp number (digits only, international format) | `D.whatsapp` in `src/index.html` (currently 919462650720) |
| Email | `D.email` in `src/index.html` |
| Services, fixed INR + USD prices, deliverables, revisions, timeline, support, WhatsApp questions | `D.services` (9 services × 3 packages: `inr`, `usd`, `items`, `rev`, `time`, `sup`, plus per-service `note` and `q`), `D.quoteQ`, `D.pricingNotes` |
| Reels (video, poster, text) | `D.reels` + files in `public/reels/` |
| Résumé | replace `public/resume.pdf` |
| Personal cinematic frames | `public/frames/` + `public/frames/manifest.json` (the `MAN` object in `src/index.html` must match the manifest) |

## Build & preview
```
npm run build      # validates config/assets, writes ./dist
npm run preview    # serve ./dist locally
```
The build fails if the WhatsApp number/email are invalid, a referenced asset is missing, a placeholder (TODO) is present, a file is over Cloudflare's 25 MiB limit, or a secret-like string is found.

## Deploy: GitHub + Cloudflare Pages (free)
1. Push this folder to a GitHub repository (the repo root = this folder, `package.json` at the top).
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick the repo.
3. Build settings: Framework preset **None** · Build command **`npm run build`** · Build output directory **`dist`** · Root directory **(leave empty)**.
4. Environment variable (optional): `NODE_VERSION = 20`.
5. Save and Deploy. Every push to `main` redeploys automatically.

## SEO
- Title, meta description, robots, Open Graph and Twitter tags are in the `<head>` of `src/index.html`; JSON-LD (Person, ProfilePage, CreativeWork, WebSite) is generated at build time from the `D` block.
- **Set your real domain** once it is known: Cloudflare Pages → Settings → Environment variables → `SITE_URL = https://your-real-domain.com` (or edit `site.config.json`). The build then adds canonical, `og:url`, `og:image`, `twitter:image`, `sitemap.xml` and the `Sitemap:` line in `robots.txt`. While `SITE_URL` is empty none of these are generated (no domain is invented).
- Google Search Console (after deployment with the real domain): add the property → verify ownership (DNS TXT record or HTML tag) → Sitemaps → submit `sitemap.xml` → URL Inspection → Request indexing for `/`.

## WhatsApp enquiry system
The pricing section has an INR/USD switch (fixed prices in each currency — nothing is converted by exchange rate; the choice is remembered in the browser). Every package button builds its message from `D.services` (service, package, INR + USD price, billing, deliverables, service-specific questions). The number lives only in `D.whatsapp`. Each card also has an "or enquire by email" fallback that opens the same message in your email client.
