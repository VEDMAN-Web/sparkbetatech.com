import 'server-only';
import { adminDb } from './db';
import { ApiError } from './errors';

const WINDOW = 15 * 60_000;
const MAX = { email: 5, ip: 20 };

// nginx sets x-real-ip. The last x-forwarded-for entry is the one our own server added.
export function clientIp(req: Request) {
  return req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() || 'local';
}

/** Counts this try first, so many tries at the same moment cannot slip past the limit. */
export async function countAttempt(ip: string, email: string) {
  const attempts = (await adminDb()).collection('attempts');
  const at = new Date();
  await attempts.insertMany([{ key: `ip:${ip}`, at }, { key: `email:${email}`, at }]);
  const since = { $gt: new Date(Date.now() - WINDOW) };
  const [byIp, byEmail] = await Promise.all([
    attempts.countDocuments({ key: `ip:${ip}`, at: since }),
    attempts.countDocuments({ key: `email:${email}`, at: since })
  ]);
  if (byIp > MAX.ip || byEmail > MAX.email) throw new ApiError(429, 'Too many tries. Wait 15 minutes and try again.');
}

export async function clearAttempts(ip: string, email: string) {
  await (await adminDb()).collection('attempts').deleteMany({ key: { $in: [`ip:${ip}`, `email:${email}`] } });
}
