import { mkdirSync } from 'node:fs';
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { config } from '../config.ts';
import * as schema from './schema.ts';

export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];

export interface Database { db: Db; kind: 'postgres' | 'pglite'; close: () => Promise<void> }

/**
 * PostgreSQL when DATABASE_URL is set. Otherwise (development only) PGlite: real Postgres compiled to WASM and
 * stored in .data/, so the project runs with nothing installed. Both use the same SQL migrations.
 */
export async function openDatabase(url = config.databaseUrl, pgliteDir: string | null = config.pgliteDir): Promise<Database> {
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 10, ssl: config.databaseSsl ? { rejectUnauthorized: true } : undefined });
    // Without this listener, a dropped idle connection would crash the whole process.
    pool.on('error', (e) => console.error('[db] idle connection lost:', e.message));
    const db = drizzlePg(pool, { schema });
    await migratePg(db, { migrationsFolder: config.migrationsDir });
    return { db, kind: 'postgres', close: () => pool.end() };
  }
  if (config.isProd) throw new Error('DATABASE_URL is required in production');
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import('@electric-sql/pglite'), import('drizzle-orm/pglite'), import('drizzle-orm/pglite/migrator'),
  ]);
  if (pgliteDir) mkdirSync(pgliteDir, { recursive: true });
  const client = new PGlite(pgliteDir ?? undefined);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: config.migrationsDir });
  // The query builders are the same; only the raw driver result type differs, and execute() is not used with it.
  return { db: db as unknown as Db, kind: 'pglite', close: () => client.close() };
}
