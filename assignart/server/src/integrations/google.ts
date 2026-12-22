import { readFile } from 'node:fs/promises';
import { JWT } from 'google-auth-library';
import { config } from '../config.ts';

const API = { sheets: 'https://sheets.googleapis.com/v4/spreadsheets', drive: 'https://www.googleapis.com/drive/v3', upload: 'https://www.googleapis.com/upload/drive/v3' };

let client: JWT | null = null;
async function authHeader(): Promise<string> {
  client ??= new JWT({
    email: config.google.serviceAccountEmail, key: config.google.privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
  });
  const { token } = await client.getAccessToken();
  if (!token) throw new Error('Google did not return an access token');
  return `Bearer ${token}`;
}

export type GoogleCall = (method: string, url: string, body?: string | Uint8Array<ArrayBuffer>, headers?: Record<string, string>) => Promise<any>;
const realCall: GoogleCall = async (method, url, body, headers = {}) => {
  const res = await fetch(url, { method, body, headers: { Authorization: await authHeader(), ...headers }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Google ${res.status}: ${(await res.text()).replace(/\s+/g, ' ').slice(0, 300)}`);
  return res.status === 204 ? null : res.json();
};
const json = { 'Content-Type': 'application/json' };

// ---------- Sheets ----------
const colName = (n: number): string => (n > 26 ? colName(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));

export interface SheetRow { tab: string; header: string[]; values: (string | number)[] }

/** Upsert keyed on column A, so a retry updates the row it wrote last time instead of adding a duplicate. */
export async function upsertRow(row: SheetRow, call: GoogleCall = realCall, sheetId = config.google.sheetId) {
  const base = `${API.sheets}/${sheetId}`;
  const range = (r: string) => encodeURIComponent(`'${row.tab}'!${r}`);
  const last = colName(row.header.length);
  let ids: string[][];
  try {
    ids = (await call('GET', `${base}/values/${range('A:A')}`)).values ?? [];
  } catch (e) {
    if (!/Unable to parse range|Google 400/.test(String(e))) throw e;
    await call('POST', `${base}:batchUpdate`, JSON.stringify({ requests: [{ addSheet: { properties: { title: row.tab } } }] }), json);
    ids = [];
  }
  if (ids.length === 0) {
    await call('PUT', `${base}/values/${range(`A1:${last}1`)}?valueInputOption=RAW`, JSON.stringify({ values: [row.header] }), json);
  }
  const at = ids.findIndex((r) => r[0] === String(row.values[0]));
  // RAW stores text as text, so nothing a student typed can become a formula.
  if (at > 0) await call('PUT', `${base}/values/${range(`A${at + 1}:${last}${at + 1}`)}?valueInputOption=RAW`, JSON.stringify({ values: [row.values] }), json);
  else await call('POST', `${base}/values/${range('A1')}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, JSON.stringify({ values: [row.values] }), json);
}

// ---------- Drive ----------
const q = (s: string) => encodeURIComponent(s);
const DRIVE_FLAGS = 'supportsAllDrives=true';
async function find(call: GoogleCall, query: string): Promise<string | null> {
  const r = await call('GET', `${API.drive}/files?q=${q(query)}&fields=files(id)&pageSize=1&includeItemsFromAllDrives=true&${DRIVE_FLAGS}`);
  return r.files?.[0]?.id ?? null;
}

/** One private folder per order. Files inherit the parent's access, so nothing is shared by link. */
export async function uploadToDrive(file: { id: string; orderRef: string; name: string; mime: string; path: string }, call: GoogleCall = realCall, root = config.google.driveFolderId): Promise<string> {
  const existing = await find(call, `appProperties has { key='assignartFile' and value='${file.id}' } and trashed=false`);
  if (existing) return existing;
  const folderQuery = `name='${file.orderRef}' and '${root}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const folder = (await find(call, folderQuery)) ?? (await call('POST', `${API.drive}/files?fields=id&${DRIVE_FLAGS}`,
    JSON.stringify({ name: file.orderRef, mimeType: 'application/vnd.google-apps.folder', parents: [root] }), json)).id;
  const boundary = `assignart-${file.id}`;
  const meta = JSON.stringify({ name: file.name, parents: [folder], appProperties: { assignartFile: file.id } });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${file.mime}\r\n\r\n`),
    await readFile(file.path), Buffer.from(`\r\n--${boundary}--`),
  ]);
  return (await call('POST', `${API.upload}/files?uploadType=multipart&fields=id&${DRIVE_FLAGS}`, body, { 'Content-Type': `multipart/related; boundary=${boundary}` })).id;
}
