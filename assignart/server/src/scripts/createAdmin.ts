/**
 * Creates an admin, or resets the password of an existing one.
 *   npm run admin:create -- you@example.com "Your Name"
 * The password is typed at a prompt, or read from ADMIN_PASSWORD for automated deploys.
 */
import { createInterface } from 'node:readline/promises';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { openDatabase } from '../db/index.ts';
import { admins, adminSessions } from '../db/schema.ts';
import { hashPassword } from '../lib/crypto.ts';

const [email = '', name = 'Admin'] = process.argv.slice(2);
if (!z.email().safeParse(email).success) { console.error('Usage: npm run admin:create -- you@example.com "Your Name"'); process.exit(1); }
let password = process.env.ADMIN_PASSWORD ?? '';
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question('Password (12 or more characters, it will be visible as you type): ');
  rl.close();
}
if (password.length < 12) { console.error('Use at least 12 characters.'); process.exit(1); }

const { db, close } = await openDatabase();
const values = { email: email.toLowerCase(), name, passwordHash: await hashPassword(password), active: true };
const [row] = await db.insert(admins).values(values).onConflictDoUpdate({ target: admins.email, set: { passwordHash: values.passwordHash, active: true } }).returning();
await db.delete(adminSessions).where(eq(adminSessions.adminId, row!.id));
console.log(`Admin ready: ${row!.email}`);
await close();
