import { BUSINESS, guidePage, NOT_FOUND_META, PAGES, servicePage, type PageMeta } from '@assignart/shared';
import { config } from './config.ts';
import type { SitePayload } from './routes/public.ts';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const json = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');
/** The day the first guides were written. */
const FIRST_GUIDES = '2026-12-23';
const clean = (path: string) => path.replace(/\/+$/, '') || '/';
/** Pages that exist right now. A service that is switched off in the dashboard loses its page. */
const livePages = (site: SitePayload) => PAGES.filter((p) => !p.service || site.services.some((s) => s.slug === p.service));
export const findPage = (path: string, site: SitePayload) => livePages(site).find((p) => p.path === clean(path));

/** The picture people see when a page is shared on WhatsApp. Services and guides have their own. */
const cardOf = (page: PageMeta) => `${config.siteUrl}/og${page.service || page.guide ? `-${page.service ?? guidePage(page.guide!)!.service}` : ''}.jpg`;

/** What the page is about, in the vocabulary search engines read. Only facts that are on the page. */
function graph(page: PageMeta, site: SitePayload): object[] {
  const home = `${config.siteUrl}/`, url = config.siteUrl + page.path, business = { '@id': `${home}#business` }, faqs = page.path === '/faqs' ? site.content.faqs : page.service ? servicePage(page.service)!.faqs : page.guide ? guidePage(page.guide)!.faqs : [];
  const out: object[] = [];
  if (page.path === '/' || page.path === '/about' || page.path === '/contact') {
    out.push({ '@type': 'ProfessionalService', ...business, name: BUSINESS.name, slogan: BUSINESS.tagline, url: home, telephone: `+${site.business.whatsapp}`, image: `${config.siteUrl}/og.jpg`, logo: `${config.siteUrl}/icon-512.png`, currenciesAccepted: 'INR',
      ...(site.business.email ? { email: site.business.email } : {}),
      address: { '@type': 'PostalAddress', addressLocality: BUSINESS.city, addressRegion: BUSINESS.region, addressCountry: 'IN' },
      areaServed: { '@type': 'GeoCircle', geoMidpoint: { '@type': 'GeoCoordinates', latitude: site.serviceArea.center.lat, longitude: site.serviceArea.center.lng }, geoRadius: site.serviceArea.radiusKm * 1000 } });
  }
  if (page.path === '/') out.push({ '@type': 'WebSite', '@id': `${home}#website`, name: BUSINESS.name, url: home, inLanguage: 'en-IN', publisher: business });
  else {
    const trail = [PAGES[0]!, ...(page.service || page.guide ? [PAGES.find((p) => p.path === (page.service ? '/services' : '/guides'))!] : []), page];
    out.push({ '@type': 'BreadcrumbList', itemListElement: trail.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, item: config.siteUrl + p.path })) });
  }
  if (page.service) {
    const s = site.services.find((x) => x.slug === page.service)!;
    out.push({ '@type': 'Service', '@id': `${url}#service`, name: `${s.name} in ${BUSINESS.city}`, serviceType: s.name, description: page.description, url, image: cardOf(page), provider: { '@type': 'ProfessionalService', ...business, name: BUSINESS.name, url: home }, areaServed: { '@type': 'City', name: BUSINESS.city },
      // Sample rates are not real offers, so search engines never see them.
      ...(s.forSchool && s.schoolMode === 'per_page' && !s.isSample ? { offers: { '@type': 'Offer', url, priceCurrency: 'INR', price: s.ratePaise / 100, priceSpecification: { '@type': 'UnitPriceSpecification', price: s.ratePaise / 100, priceCurrency: 'INR', unitText: 'page' } } } : {}) });
  }
  if (page.guide) {
    const g = guidePage(page.guide)!, maker = { '@type': 'Organization', ...business, name: BUSINESS.name, url: home, logo: `${config.siteUrl}/icon-512.png` };
    out.push({ '@type': 'Article', '@id': `${url}#article`, headline: g.heading, description: page.description, mainEntityOfPage: url, image: cardOf(page), datePublished: FIRST_GUIDES, dateModified: g.updated, inLanguage: 'en-IN', author: maker, publisher: maker });
  }
  if (faqs.length) out.push({ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  return out;
}

/** Fills index.html: tags in the head, the drawn page in the body and the site's data for the app to start from. */
export function renderHtml(template: string, urlPath: string, site: SitePayload, body = ''): { html: string; status: number } {
  const path = clean(urlPath), page = findPage(path, site), isAdmin = path === '/admin' || path.startsWith('/admin/');
  const meta = page ?? (isAdmin ? { ...NOT_FOUND_META, title: 'AssignArt admin', description: '' } : NOT_FOUND_META);
  const index = config.allowIndexing && Boolean(page) && path !== '/track';
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta name="robots" content="${index ? 'index,follow,max-image-preview:large,max-snippet:-1' : 'noindex,nofollow'}">`,
    `<meta property="og:type" content="${page?.guide ? 'article' : 'website'}">`, '<meta property="og:locale" content="en_IN">', `<meta property="og:site_name" content="${BUSINESS.name}">`,
    `<meta property="og:title" content="${esc(meta.title)}">`, `<meta property="og:description" content="${esc(meta.description)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  if (config.googleVerification) tags.push(`<meta name="google-site-verification" content="${esc(config.googleVerification)}">`);
  if (config.siteUrl && page) {
    const url = config.siteUrl + path;
    tags.push(`<link rel="canonical" href="${url}">`, `<meta property="og:url" content="${url}">`, `<meta property="og:image" content="${cardOf(page)}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', '<meta property="og:image:alt" content="AssignArt student files with coloured covers">',
      `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@graph': graph(page, site) })}</script>`);
  }
  const data = `<script type="application/json" id="site-data">${json(site)}</script>`;
  return { html: template.replace('<!--meta-->', () => tags.join('\n    ')).replace('<!--app-->', () => body).replace('<!--data-->', () => (isAdmin ? '' : data)), status: page || isAdmin || path.startsWith('/order/confirmed/') ? 200 : 404 };
}

export const robotsTxt = () => (config.allowIndexing
  ? `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nDisallow: /order/confirmed\nSitemap: ${config.siteUrl}/sitemap.xml\n`
  : 'User-agent: *\nDisallow: /\n');
export const sitemapXml = (site: SitePayload) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
  livePages(site).filter((p) => p.path !== '/track').map((p) => `  <url><loc>${config.siteUrl}${p.path}</loc>${p.guide ? `<lastmod>${guidePage(p.guide)!.updated}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`;
