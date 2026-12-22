import { sql } from 'drizzle-orm';
import type { Tx } from '../db/index.ts';
import { notifications, syncJobs } from '../db/schema.ts';

/** Call inside the business transaction: the sync job exists if and only if the change was saved. */
export async function enqueueSync(tx: Tx, entity: 'orders' | 'payments' | 'quotations' | 'files', entityId: string) {
  const target = entity === 'files' ? 'drive' : 'sheets';
  await tx.insert(syncJobs).values({ target, entity, entityId }).onConflictDoUpdate({
    target: [syncJobs.target, syncJobs.entity, syncJobs.entityId],
    set: { status: 'pending', attempts: 0, lastError: null, nextAttemptAt: new Date(), revision: sql`${syncJobs.revision} + 1` },
  });
}
export async function notify(tx: Tx, type: (typeof notifications.$inferInsert)['type'], title: string, orderId?: string) {
  await tx.insert(notifications).values({ type, title, orderId });
}
