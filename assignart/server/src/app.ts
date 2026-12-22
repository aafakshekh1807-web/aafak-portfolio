import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from './config.ts';
import type { Db } from './db/index.ts';
import { AppError } from './lib/errors.ts';
import { errorHandler } from './lib/http.ts';
import { findPage, renderHtml, robotsTxt, sitemapXml } from './meta.ts';
import { adminRouter } from './routes/admin.ts';
import { publicRouter, sitePayload, webhookRouter, type SitePayload } from './routes/public.ts';

export function createApp(db: Db) {
  const app = express();
  app.disable('x-powered-by');
  // Set to the exact number of proxies in front, otherwise clients could spoof their IP and dodge rate limits.
  app.set('trust proxy', config.trustProxy);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://checkout.razorpay.com', 'https://maps.googleapis.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleapis.com', 'https://*.gstatic.com', 'https://*.razorpay.com'],
        connectSrc: ["'self'", 'https://*.razorpay.com', 'https://*.googleapis.com'],
        frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
        workerSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'self'"],
        upgradeInsecureRequests: config.siteUrl.startsWith('https://') ? [] : null,
      },
    },
    // Razorpay's checkout opens bank pages in a popup.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    strictTransportSecurity: config.siteUrl.startsWith('https://') ? undefined : false,
  }));
  app.use(compression());

  app.use('/api/webhooks', webhookRouter(db));
  app.use('/api', express.json({ limit: '200kb' }));
  app.use('/api/admin', adminRouter(db));
  app.use('/api', publicRouter(db));
  app.use('/api', () => { throw new AppError(404, 'NOT_FOUND', 'Unknown API route.'); });

  app.get('/robots.txt', (_req, res) => { res.type('text/plain').send(robotsTxt()); });
  app.get('/sitemap.xml', async (_req, res) => {
    if (!config.siteUrl) throw new AppError(404, 'NOT_FOUND', 'SITE_URL is not configured.');
    res.type('application/xml').send(sitemapXml(await sitePayload(db)));
  });

  // In development Vite serves the client; in production this process serves the build.
  const indexFile = path.join(config.clientDir, 'index.html');
  if (existsSync(indexFile)) {
    const template = readFileSync(indexFile, 'utf8');
    app.use('/assets', express.static(path.join(config.clientDir, 'assets'), { immutable: true, maxAge: '1y', index: false }), (_req, res) => { res.status(404).end(); });
    app.use(express.static(config.clientDir, { maxAge: '1h', index: false }));
    const draw = drawer();
    app.get('/{*path}', async (req, res) => {
      // One address per page: /pricing/ moves to /pricing.
      if (req.path !== '/' && req.path.endsWith('/')) { res.redirect(301, `/${req.path.replace(/^\/+|\/+$/g, '')}${req.url.slice(req.path.length)}`); return; }
      const site = await sitePayload(db), { html, status } = renderHtml(template, req.path, site, await draw(req.path, site));
      res.status(status).set('Cache-Control', 'no-cache').type('html').send(html);
    });
  }
  app.use(errorHandler);
  return app;
}

/** Draws public pages with the client's own code. Each page is kept until something on the site changes. */
function drawer() {
  const load = existsSync(config.clientServerEntry) ? (import(pathToFileURL(config.clientServerEntry).href) as Promise<{ render(path: string, site: SitePayload): Promise<string> }>) : null;
  load?.catch(() => {});
  let seen = '';
  const pages = new Map<string, string>();
  return async (path: string, site: SitePayload) => {
    // The order form and tracking depend on what the visitor has saved, so the browser draws those.
    if (!load || !findPage(path, site) || path === '/order' || path === '/track') return '';
    const now = JSON.stringify(site);
    if (now !== seen) { seen = now; pages.clear(); }
    try {
      const html = pages.get(path) ?? await (await load).render(path, site);
      pages.set(path, html);
      return html;
    } catch (e) { console.error('Page could not be drawn on the server', path, e); return ''; }
  };
}
