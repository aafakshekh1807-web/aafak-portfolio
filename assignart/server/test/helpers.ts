import { randomUUID } from 'node:crypto';
import pg from 'pg';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { openDatabase, type Database } from '../src/db/index.ts';
import { admins } from '../src/db/schema.ts';
import { hashPassword } from '../src/lib/crypto.ts';
import { prepareStorage } from '../src/lib/storage.ts';
import { seedCatalog } from '../src/services/seed.ts';
import { DEFAULTS, saveSetting, type AllSettings } from '../src/services/settings.ts';

export const ADMIN = { email: 'admin@example.test', password: 'correct horse battery' };
export const JODHPUR = { lat: 26.2389, lng: 73.0243 };

/** Uses TEST_DATABASE_URL (a fresh schema-less database per file) or in-memory PGlite when it is not set. */
export async function setup() {
  await prepareStorage();
  let database: Database, drop = async () => {};
  const base = process.env.TEST_DATABASE_URL;
  if (base) {
    const name = `t_${randomUUID().replace(/-/g, '')}`;
    const admin = new pg.Client({ connectionString: base });
    await admin.connect();
    await admin.query(`create database ${name}`);
    const url = new URL(base); url.pathname = `/${name}`;
    database = await openDatabase(url.toString());
    drop = async () => { await admin.query(`drop database ${name} with (force)`); await admin.end(); };
  } else database = await openDatabase('', null);
  const { db } = database;
  await seedCatalog(db);
  await db.insert(admins).values({ email: ADMIN.email, name: 'Test admin', passwordHash: await hashPassword(ADMIN.password) });
  const app = createApp(db);
  // Each caller gets its own IP so rate limits only bite in the test that is about them.
  app.set('trust proxy', true);
  let ip = 0;
  const from = () => `10.0.${(ip >> 8) & 255}.${ip++ & 255}`;
  const api = request(app);
  const set = <K extends keyof AllSettings>(key: K, patch: Partial<AllSettings[K]>) => saveSetting(db, key, { ...DEFAULTS[key], ...patch } as AllSettings[K]);
  const site = (await api.get('/api/site')).body;
  const service = (slug: string) => site.services.find((s: any) => s.slug === slug);

  const order = (over: { audience?: 'school' | 'college'; slug?: string; work?: object; contact?: object; [k: string]: unknown } = {}) => {
    const { audience = 'school', slug = 'assignment', work, contact, ...rest } = over;
    return {
      idempotencyKey: randomUUID(),
      academic: audience === 'school' ? { audience, classLevel: 10 } : { audience, collegeName: 'JNVU', course: 'BCA', semester: '3' },
      work: { serviceId: service(slug).id, subject: 'Physics', workFormat: 'handwritten', deadline: new Date(Date.now() + 7 * 86_400_000).toISOString(), workTitle: 'Light and lenses', workDescription: 'Ten questions with ray diagrams', pages: 10, quantity: 1, materialBy: 'student', ...work },
      files: [], contact: { name: 'Asha', phone: '98290 12345', whatsapp: '9829012345', email: '', consent: true, ...contact },
      deliveryMethod: 'delivery', location: { address: '12 Sardarpura, Jodhpur', pincode: '342003', ...JODHPUR, source: 'gps' },
      paymentMethod: audience === 'school' ? 'cod' : null, expectedTotalPaise: audience === 'school' ? 10000 : null, ...rest,
    };
  };
  const place = async (over = {}) => {
    const res = await api.post('/api/orders').set('X-Forwarded-For', from()).send(order(over));
    if (res.status !== 201) throw new Error(`order failed: ${JSON.stringify(res.body)}`);
    return { ref: res.body.ref as string, auth: { Authorization: `Bearer ${res.body.accessToken}` } };
  };
  const mine = async (auth: object) => (await api.get('/api/my-order').set(auth as any)).body.order;
  const login = async () => {
    const res = await api.post('/api/admin/login').set('X-Forwarded-For', from()).send(ADMIN);
    return { Cookie: res.headers['set-cookie']![0]!.split(';')[0]! };
  };
  const findId = async (cookie: object, ref: string): Promise<string> => (await api.get(`/api/admin/orders?q=${ref}`).set(cookie as any)).body.rows[0].id;
  return { db, api, set, site, service, order, place, mine, login, findId, from, close: async () => { await database.close(); await drop(); } };
}
export type Ctx = Awaited<ReturnType<typeof setup>>;
