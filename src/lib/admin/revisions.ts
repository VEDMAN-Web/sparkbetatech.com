import 'server-only';
import { ObjectId } from 'mongodb';
import type { User } from './auth';
import { adminDb } from './db';

export type RevisionDoc = { _id: ObjectId; of: string; ref: string; data: any; by: string; at: Date; action: string; title: string };

const KEEP = 30;

/** Notes a change in the history and keeps the last 30 for each document. */
export async function addRevision(user: User, r: { of: string; ref: string; action: string; title: string; data?: unknown }) {
  const revisions = (await adminDb()).collection<RevisionDoc>('revisions');
  await revisions.insertOne({ _id: new ObjectId(), data: null, ...r, by: user.name, at: new Date() });
  const old = await revisions.find({ of: r.of, ref: r.ref }).sort({ at: -1, _id: -1 }).skip(KEEP).project({ _id: 1 }).toArray();
  if (old.length) await revisions.deleteMany({ _id: { $in: old.map((x) => x._id) } });
}

export const recentActivity = async (limit: number, filter = {}) =>
  (await adminDb()).collection<RevisionDoc>('revisions').find(filter).sort({ at: -1, _id: -1 }).limit(limit).project<Omit<RevisionDoc, 'data'>>({ data: 0 }).toArray();
