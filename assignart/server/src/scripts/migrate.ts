import { openDatabase } from '../db/index.ts';
import { seedCatalog } from '../services/seed.ts';
const { db, kind, close } = await openDatabase();
await seedCatalog(db);
console.log(`Migrations applied (${kind}).`);
await close();
