import 'server-only';
import { ObjectId, type Db, type IndexDescription } from 'mongodb';
import { db } from '@/lib/db';
import { ApiError } from './errors';

const INDEXES: Record<string, IndexDescription[]> = {
  users: [{ key: { email: 1 }, unique: true }],
  sessions: [{ key: { expiresAt: 1 }, expireAfterSeconds: 0 }],
  attempts: [{ key: { at: 1 }, expireAfterSeconds: 900 }, { key: { key: 1 } }],
  previews: [{ key: { at: 1 }, expireAfterSeconds: 3600 }],
  revisions: [{ key: { of: 1, ref: 1, at: -1 } }, { key: { at: -1 } }],
  redirects: [{ key: { from: 1 }, unique: true }],
  pages: [{ key: { path: 1 }, unique: true }],
  posts: [{ key: { slug: 1 }, unique: true }],
  leads: [{ key: { status: 1, createdAt: -1 } }],
  applications: [{ key: { status: 1, createdAt: -1 } }],
  visits: [{ key: { day: 1 } }, { key: { at: 1 }, expireAfterSeconds: 400 * 86400 }],
  jobs: [{ key: { slug: 1 }, unique: true }],
  media: [{ key: { createdAt: -1 } }]
};

const store = globalThis as unknown as { __adminIndexes?: Promise<void> };

async function ensureIndexes(d: Db) {
  for (const [name, indexes] of Object.entries(INDEXES)) {
    // An index made elsewhere with other options must not stop the panel from working.
    await d.collection(name).createIndexes(indexes).catch((e: Error) => console.error(`Index on ${name}: ${e.message}`));
  }
}

export async function adminDb(): Promise<Db> {
  const d = await db();
  await (store.__adminIndexes ??= ensureIndexes(d));
  return d;
}

export function oid(id: unknown): ObjectId {
  if (typeof id !== 'string' || !/^[0-9a-f]{24}$/i.test(id)) throw new ApiError(404, 'This item was not found.');
  return new ObjectId(id);
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive "contains" search for text a person typed. */
export const contains = (q: string) => ({ $regex: escapeRegex(q.slice(0, 100)), $options: 'i' });

/** Plain JSON copy that is safe to hand to a client component. */
export const plain = <T>(v: unknown): T => JSON.parse(JSON.stringify(v)) as T;
