import 'server-only';
import type { ObjectId } from 'mongodb';
import type { Lead } from '@/cms/types';
import type { User } from './auth';
import { adminDb, contains } from './db';
import { ApiError } from './errors';
import { isLeadStatus, LEAD_STATUS } from './leads-defs';
import { addRevision } from './revisions';

export type LeadDoc = Omit<Lead, '_id'> & { _id: ObjectId };
const PER_PAGE = 30;
const table = async () => (await adminDb()).collection<LeadDoc>('leads');

function filterFor(status: string, q: string) {
  const search = q && ['name', 'email', 'phone', 'company', 'message', 'need'].map((key) => ({ [key]: contains(q) }));
  return { ...(isLeadStatus(status) && { status }), ...(search && { $or: search }) };
}

export async function findLeads(status: string, q: string, page: number) {
  const t = await table();
  const filter = filterFor(status, q);
  const [items, total, groups] = await Promise.all([
    t.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).toArray(),
    t.countDocuments(filter),
    t.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$status', n: { $sum: 1 } } }]).toArray()
  ]);
  return { items, total, pages: Math.max(1, Math.ceil(total / PER_PAGE)), counts: Object.fromEntries(groups.map((g) => [g._id, g.n])) as Record<string, number> };
}

export const countNewLeads = async () => (await table()).countDocuments({ status: 'new' });

export async function updateLead(id: ObjectId, body: Record<string, any>, user: User) {
  const t = await table();
  if (isLeadStatus(body.status)) {
    const old = await t.findOneAndUpdate({ _id: id }, { $set: { status: body.status } });
    if (!old) throw new ApiError(404, 'This enquiry was not found.');
    if (old.status !== body.status) await addRevision(user, { of: 'leads', ref: String(id), action: `marked as ${LEAD_STATUS[body.status].toLowerCase()} the enquiry from`, title: old.name });
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 4000) : '';
  if (note) {
    const done = await t.updateOne({ _id: id }, { $push: { notes: { text: note, by: user.name, at: new Date() } } });
    if (!done.matchedCount) throw new ApiError(404, 'This enquiry was not found.');
  }
}

export async function deleteLead(id: ObjectId, user: User) {
  const gone = await (await table()).findOneAndDelete({ _id: id });
  if (!gone) throw new ApiError(404, 'This enquiry was not found.');
  await addRevision(user, { of: 'leads', ref: String(id), action: 'deleted the enquiry from', title: gone.name });
}

// A cell that starts with one of these could run as a formula when the file is opened in Excel.
const cell = (v: unknown) => {
  const s = String(v ?? '');
  return `"${(/^[=+\-@\t\r\n]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function leadsCsv(status: string, q: string) {
  const leads = await (await table()).find(filterFor(status, q)).sort({ createdAt: -1 }).toArray();
  const head = ['Date', 'Status', 'Name', 'Email', 'Phone', 'Company', 'Needs', 'Message', 'Page', 'Came from', 'Campaign', 'Notes'];
  const rows = leads.map((l) => [
    l.createdAt.toISOString().slice(0, 16).replace('T', ' '), LEAD_STATUS[l.status], l.name, l.email, l.phone, l.company, l.need, l.message, l.page, l.referrer,
    Object.values(l.utm ?? {}).join(' / '), (l.notes ?? []).map((n) => `${n.by}: ${n.text}`).join(' | ')
  ]);
  return '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
