import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { config } from '../config.ts';

const SCRYPT = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const derive = (password: string, salt: Buffer, opts = SCRYPT) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize('NFKC'), salt, 32, opts, (e, k) => (e ? reject(e) : resolve(k))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, N, r, p, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await derive(password, Buffer.from(salt, 'base64'), { N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem });
  return timingSafeEqual(actual, expected);
}

export const randomToken = () => randomBytes(32).toString('base64url');
export const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export const hmacHex = (secret: string, value: string | Buffer) => createHmac('sha256', secret).update(value).digest('hex');
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** 10 characters from 31 unambiguous symbols: about 49 bits, so references cannot be guessed in sequence. */
const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newOrderRef = () => 'AA-' + Array.from({ length: 10 }, () => REF_ALPHABET[randomInt(REF_ALPHABET.length)]).join('');

const ACCESS_TTL_MS = 12 * 60 * 60 * 1000;
export function signOrderAccess(orderId: string, now = Date.now()): string {
  const body = `${orderId}.${now + ACCESS_TTL_MS}`;
  return `${body}.${hmacHex(config.secret, `order-access:${body}`)}`;
}
export function verifyOrderAccess(token: string, now = Date.now()): string | null {
  const [orderId, exp, sig] = token.split('.');
  if (!orderId || !exp || !sig) return null;
  if (!safeEqual(sig, hmacHex(config.secret, `order-access:${orderId}.${exp}`))) return null;
  return Number(exp) > now ? orderId : null;
}
