import { NOT_FOUND_META, PAGES, BUSINESS } from '@assignart/shared';
import { config } from './config.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Fills the <!--meta--> slot in index.html so crawlers and link previews get real tags without running JS. */
export function renderHtml(template: string, urlPath: string, site: { content: { faqs: { q: string; a: string }[] } }): { html: string; status: number } {
  const { faqs } = site.content;
  const path = urlPath.replace(/\/+$/, '') || '/';
  const page = PAGES.find((p) => p.path === path);
  const isAdmin = path === '/admin' || path.startsWith('/admin/');
  const meta = page ?? (isAdmin ? { ...NOT_FOUND_META, title: 'AssignArt admin', description: '' } : NOT_FOUND_META);
  const index = config.allowIndexing && Boolean(page) && path !== '/track';
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta name="robots" content="${index ? 'index,follow' : 'noindex,nofollow'}">`,
    '<meta property="og:type" content="website">', `<meta property="og:site_name" content="${BUSINESS.name}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`, `<meta property="og:description" content="${esc(meta.description)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  if (config.siteUrl && page) {
    const url = config.siteUrl + (path === '/' ? '/' : path);
    tags.push(`<link rel="canonical" href="${url}">`, `<meta property="og:url" content="${url}">`, `<meta property="og:image" content="${config.siteUrl}/og.jpg">`);
    const data: object[] = [];
    if (path === '/') {
      data.push({ '@context': 'https://schema.org', '@type': 'ProfessionalService', name: BUSINESS.name, slogan: BUSINESS.tagline, url, telephone: `+${BUSINESS.whatsapp}`, image: `${config.siteUrl}/og.jpg`,
        areaServed: { '@type': 'City', name: BUSINESS.city }, address: { '@type': 'PostalAddress', addressLocality: BUSINESS.city, addressRegion: BUSINESS.region, addressCountry: 'IN' } });
    }
    if (path === '/faqs' && faqs.length) {
      data.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
    }
    for (const d of data) tags.push(`<script type="application/ld+json">${JSON.stringify(d).replace(/</g, '\\u003c')}</script>`);
  }
  const data = `<script type="application/json" id="site-data">${JSON.stringify(site).replace(/</g, '\\u003c')}</script>`;
  return { html: template.replace('<!--meta-->', () => tags.join('\n    ')).replace('<!--data-->', () => (isAdmin ? '' : data)), status: page || isAdmin ? 200 : 404 };
}

export const robotsTxt = () => (config.allowIndexing
  ? `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nSitemap: ${config.siteUrl}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n');
export const sitemapXml = () => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
  PAGES.filter((p) => p.path !== '/track').map((p) => `  <url><loc>${config.siteUrl}${p.path}</loc></url>`).join('\n')}\n</urlset>\n`;
