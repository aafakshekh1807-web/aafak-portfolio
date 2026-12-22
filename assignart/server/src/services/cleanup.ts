import { and, eq, isNull, lt } from 'drizzle-orm';
import type { Db } from '../db/index.ts';
import { orderFiles } from '../db/schema.ts';
import { removeStored } from '../lib/storage.ts';

/** Uploads that never became part of an order are deleted after a day. */
export async function removeAbandonedUploads(db: Db, olderThanMs = 24 * 60 * 60_000) {
  const rows = await db.select().from(orderFiles).where(and(isNull(orderFiles.orderId), lt(orderFiles.createdAt, new Date(Date.now() - olderThanMs))));
  for (const f of rows) {
    const gone = await db.delete(orderFiles).where(and(eq(orderFiles.id, f.id), isNull(orderFiles.orderId))).returning();
    if (gone.length) await removeStored(f.storageKey);
  }
  return rows.length;
}
