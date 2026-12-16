import 'server-only';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { ApiError } from './errors';

const OPTIONS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize('NFKC'), salt, 64, OPTIONS, (err, key) => (err ? reject(err) : resolve(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(password, salt)).toString('base64')}`;
}

// Compared when the email is unknown, so both cases take the same time.
const NOBODY = `${randomBytes(16).toString('base64')}.${randomBytes(64).toString('base64')}`;

export async function checkPassword(password: string, stored = NOBODY) {
  const [salt, key] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
  return timingSafeEqual(await derive(password, salt), key);
}

export function validPassword(v: unknown): string {
  if (typeof v !== 'string' || v.length < 10) throw new ApiError(400, 'Use a password with at least 10 characters.');
  if (v.length > 200) throw new ApiError(400, 'This password is too long.');
  return v;
}

export function sameText(a: string, b: string) {
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}
