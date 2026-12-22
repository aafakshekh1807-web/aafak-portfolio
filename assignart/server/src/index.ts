import { createApp } from './app.ts';
import { config, integrations } from './config.ts';
import { openDatabase } from './db/index.ts';
import { prepareStorage } from './lib/storage.ts';
import { removeAbandonedUploads } from './services/cleanup.ts';
import { seedCatalog } from './services/seed.ts';
import { processSyncQueue } from './services/sync.ts';

await prepareStorage();
const { db, kind, close } = await openDatabase();
await seedCatalog(db);

const server = createApp(db).listen(config.port, () => {
  console.log(`[api] http://localhost:${config.port} (${kind}${config.isProd ? ', production' : ''})`);
  for (const [name, ready] of Object.entries(integrations)) if (!ready()) console.log(`[api] ${name}: not configured, see docs/INTEGRATIONS.md`);
});

/** Runs a job repeatedly without ever overlapping itself. */
function every(ms: number, name: string, job: () => Promise<unknown>) {
  let busy = false;
  return setInterval(() => {
    if (busy) return;
    busy = true;
    job().catch((e) => console.error(`[${name}]`, e)).finally(() => { busy = false; });
  }, ms);
}
const timers = [every(15_000, 'sync', () => processSyncQueue(db)), every(60 * 60_000, 'cleanup', () => removeAbandonedUploads(db))];

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    timers.forEach(clearInterval);
    server.close(() => { void close().then(() => process.exit(0)); });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
