import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
/** server/ whether running from src/ or the bundled dist/ */
export const serverRoot = path.resolve(here, '..');
const envFile = path.resolve(serverRoot, '../.env');
if (process.env.NODE_ENV !== 'test' && existsSync(envFile)) process.loadEnvFile(envFile);

const env = (key: string) => (process.env[key] ?? '').trim();
const isProd = env('NODE_ENV') === 'production';

const sessionSecret = env('APP_SECRET') || (isProd ? '' : 'dev-only-secret-do-not-use-in-production');
if (sessionSecret.length < 32) throw new Error('APP_SECRET must be set to a random string of at least 32 characters');
if (isProd && !env('DATABASE_URL')) throw new Error('DATABASE_URL is required in production');

const siteUrl = env('SITE_URL').replace(/\/+$/, '');
if (siteUrl && !/^https?:\/\/[^/]+$/.test(siteUrl)) throw new Error('SITE_URL must be an origin such as https://your-domain.com');

export const config = {
  isProd,
  port: Number(env('PORT') || 4000),
  databaseUrl: env('DATABASE_URL'),
  databaseSsl: env('DATABASE_SSL') === 'true',
  pgliteDir: path.resolve(serverRoot, '..', env('PGLITE_DIR') || '.data/pglite'),
  secret: sessionSecret,
  siteUrl,
  /** Indexing stays off until a real domain is set and this is switched on. */
  allowIndexing: env('ALLOW_INDEXING') === 'true' && siteUrl.startsWith('https://'),
  /** From Google Search Console, if you verify with a meta tag. */
  googleVerification: env('GOOGLE_SITE_VERIFICATION'),
  trustProxy: Number(env('TRUST_PROXY') || 0),
  storageDir: path.resolve(serverRoot, '..', env('STORAGE_DIR') || 'storage'),
  clientDir: path.resolve(serverRoot, '../client/dist'),
  clientServerEntry: path.resolve(serverRoot, '../client/dist-server/entry-server.js'),
  migrationsDir: path.resolve(serverRoot, 'migrations'),
  razorpay: {
    keyId: env('RAZORPAY_KEY_ID'),
    keySecret: env('RAZORPAY_KEY_SECRET'),
    webhookSecret: env('RAZORPAY_WEBHOOK_SECRET'),
    apiBase: env('RAZORPAY_API_BASE') || 'https://api.razorpay.com/v1',
  },
  google: {
    /** Referrer-restricted key for the map widget. Public by design. */
    mapsBrowserKey: env('GOOGLE_MAPS_BROWSER_KEY'),
    /** IP-restricted key for Geocoding. Never leaves the server. */
    mapsServerKey: env('GOOGLE_MAPS_SERVER_KEY'),
    serviceAccountEmail: env('GOOGLE_SERVICE_ACCOUNT_EMAIL'),
    privateKey: env('GOOGLE_PRIVATE_KEY').replace(/\\n/g, '\n'),
    sheetId: env('GOOGLE_SHEET_ID'),
    driveFolderId: env('GOOGLE_DRIVE_FOLDER_ID'),
  },
};
export type Config = typeof config;

export const integrations = {
  razorpay: () => Boolean(config.razorpay.keyId && config.razorpay.keySecret),
  razorpayWebhook: () => Boolean(config.razorpay.webhookSecret),
  sheets: () => Boolean(config.google.serviceAccountEmail && config.google.privateKey && config.google.sheetId),
  drive: () => Boolean(config.google.serviceAccountEmail && config.google.privateKey && config.google.driveFolderId),
  mapsBrowser: () => Boolean(config.google.mapsBrowserKey),
  mapsServer: () => Boolean(config.google.mapsServerKey),
};
