import 'server-only';
import { unlink } from 'node:fs/promises';
import type { ObjectId } from 'mongodb';
import type { Application } from '@/cms/types';
import { cvPath } from '@/lib/cv';
import { APPLICATION_STATUS, isApplicationStatus } from './applications-defs';
import type { User } from './auth';
import { toCsv } from './csv';
import { adminDb, contains } from './db';
import { ApiError } from './errors';
import { addRevision } from './revisions';

export type ApplicationDoc = Omit<Application, '_id'> & { _id: ObjectId };
type Filter = { status: string; job: string; q: string };
const PER_PAGE = 30;
const table = async () => (await adminDb()).collection<ApplicationDoc>('applications');
const gone = () => new ApiError(404, 'This application was not found.');

const filterFor = ({ status, job, q }: Filter) => ({
  ...(isApplicationStatus(status) && { status }), ...(job && { job: job === 'any' ? '' : job }),
  ...(q && { $or: ['name', 'email', 'phone', 'city', 'jobTitle', 'message'].map((key) => ({ [key]: contains(q) })) })
});

export async function findApplications(f: Filter, page: number) {
  const t = await table();
  const filter = filterFor(f);
  const [items, total, groups] = await Promise.all([
    t.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).toArray(),
    t.countDocuments(filter),
    t.aggregate<{ _id: string; n: number }>([{ $match: filterFor({ ...f, status: '' }) }, { $group: { _id: '$status', n: { $sum: 1 } } }]).toArray()
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / PER_PAGE)), counts: Object.fromEntries(groups.map((g) => [g._id, g.n])) as Record<string, number> };
}

export const countNewApplications = async () => (await table()).countDocuments({ status: 'new' });

/** How many people applied for each vacancy, spam not counted. */
export async function applicationsPerJob() {
  const groups = await (await table()).aggregate<{ _id: string; n: number }>([{ $match: { status: { $ne: 'spam' } } }, { $group: { _id: '$job', n: { $sum: 1 } } }]).toArray();
  return Object.fromEntries(groups.map((g) => [g._id, g.n])) as Record<string, number>;
}

export async function updateApplication(id: ObjectId, body: Record<string, any>, user: User) {
  const t = await table();
  if (isApplicationStatus(body.status)) {
    const old = await t.findOneAndUpdate({ _id: id }, { $set: { status: body.status } });
    if (!old) throw gone();
    if (old.status !== body.status) await addRevision(user, { of: 'applications', ref: String(id), action: `marked as ${APPLICATION_STATUS[body.status].toLowerCase()} the application of`, title: old.name });
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 4000) : '';
  if (note && !(await t.updateOne({ _id: id }, { $push: { notes: { text: note, by: user.name, at: new Date() } } })).matchedCount) throw gone();
}

/** Removes the application and the CV file with it. */
export async function deleteApplication(id: ObjectId, user: User) {
  const doc = await (await table()).findOneAndDelete({ _id: id });
  if (!doc) throw gone();
  await unlink(cvPath(doc.cv.file)).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e; });
  await addRevision(user, { of: 'applications', ref: String(id), action: 'deleted the application of', title: doc.name });
}

export async function applicationsCsv(f: Filter) {
  const list = await (await table()).find(filterFor(f)).sort({ createdAt: -1 }).toArray();
  const head = ['Date', 'Status', 'Job', 'Name', 'Phone', 'Email', 'City', 'Experience', 'Link', 'Proud of', 'CV', 'Notes'];
  return toCsv([head, ...list.map((a) => [a.createdAt.toISOString().slice(0, 16).replace('T', ' '), APPLICATION_STATUS[a.status], a.jobTitle, a.name, a.phone, a.email, a.city, a.level, a.link, a.message, a.cv.name, (a.notes ?? []).map((n) => `${n.by}: ${n.text}`).join(' | ')])]);
}
