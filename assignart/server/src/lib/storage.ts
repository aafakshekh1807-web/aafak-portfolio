import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { config } from '../config.ts';

/** Private disk storage. Nothing in here is ever served statically; downloads go through an admin-only route. */
const filesDir = path.join(config.storageDir, 'files');
export const tmpDir = path.join(config.storageDir, 'tmp');

export async function prepareStorage() {
  await mkdir(filesDir, { recursive: true, mode: 0o700 });
  await mkdir(tmpDir, { recursive: true, mode: 0o700 });
}
/** Keys are generated here, never taken from the uploaded file name. */
export async function storeFile(tmpPath: string, ext: string): Promise<string> {
  const key = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  await mkdir(path.dirname(path.join(filesDir, key)), { recursive: true, mode: 0o700 });
  await rename(tmpPath, path.join(filesDir, key));
  return key;
}
export function storedPath(key: string): string {
  const full = path.resolve(filesDir, key);
  if (!full.startsWith(filesDir + path.sep)) throw new Error('Invalid storage key');
  return full;
}
export const removeStored = (key: string) => rm(storedPath(key), { force: true });
