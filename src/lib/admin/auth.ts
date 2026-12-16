import 'server-only';
import { cache } from 'react';
import { createHmac, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ObjectId } from 'mongodb';
import { adminDb } from './db';

export type Role = 'owner' | 'editor' | 'hr';
export const ROLE_NAME: Record<Role, string> = { owner: 'Owner', editor: 'Editor', hr: 'HR' };
/** Vacancies and applicants hold personal data: only the owner and HR see them. HR sees nothing else. */
export type Area = 'website' | 'careers' | 'any';
export const mayOpen = (role: Role, area: Area) => area === 'any' || role === 'owner' || (area === 'careers') === (role === 'hr');
export type UserDoc = { _id: ObjectId; name: string; email: string; role: Role; password: string; disabled?: boolean; createdAt: Date; lastLogin?: Date };
export type User = { id: string; name: string; email: string; role: Role };
type SessionDoc = { _id: string; userId: ObjectId; createdAt: Date; expiresAt: Date };

const COOKIE = 'sbt_admin';
const DAYS = 30;

const hashToken = (token: string) => {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set');
  return createHmac('sha256', secret).update(token).digest('hex');
};

export async function startSession(userId: ObjectId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const d = await adminDb();
  await d.collection<SessionDoc>('sessions').insertOne({ _id: hashToken(token), userId, createdAt: new Date(now), expiresAt: new Date(now + DAYS * 86400_000) });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: DAYS * 86400 });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await adminDb()).collection<SessionDoc>('sessions').deleteOne({ _id: hashToken(token) });
  jar.delete(COOKIE);
}

/** The person who is logged in, or null. Read once per request. */
export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const d = await adminDb();
  const session = await d.collection<SessionDoc>('sessions').findOne({ _id: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await d.collection<UserDoc>('users').findOne({ _id: session.userId, disabled: { $ne: true } });
  return user && { id: String(user._id), name: user.name, email: user.email, role: user.role };
});

/** For every admin page: sends people who are not logged in to the login screen. */
export async function requireUser(area: Area = 'website'): Promise<User> {
  const user = await getUser();
  if (!user) redirect('/admin/login');
  if (!mayOpen(user.role, area)) redirect(user.role === 'hr' ? '/admin/careers/applications' : '/admin');
  return user;
}
