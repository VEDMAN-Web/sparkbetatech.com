import 'server-only';
import { ObjectId } from 'mongodb';
import type { Page, Post } from '@/cms/types';
import { refreshSite } from '@/lib/refresh';
import type { User } from './auth';
import { adminDb } from './db';
import { ApiError } from './errors';
import { addRevision } from './revisions';
import { moveAddress } from './redirects';

// Pages and posts are saved the same way. Changes to something that is already on the website
// wait in "drafts" until they are published, so visitors never see half-finished work.

export type Kind = 'pages' | 'posts';
export type Content = Record<string, any>;
type Doc = Content & { _id: ObjectId; status: 'published' | 'draft' | 'scheduled'; updatedAt: Date; updatedBy?: string };
export type DraftDoc = { _id: string; content: Content; updatedAt: Date; updatedBy: string };

export const addressOf = (kind: Kind, c: Content) => (kind === 'pages' ? c.path : `/blog/${c.slug}`);
const nameOf = (kind: Kind, c: Content): string => (kind === 'pages' ? c.name : c.title);
const draftId = (kind: Kind, id: ObjectId) => `${kind}:${id}`;

/** A scheduled post whose time has come is on the website like any other. */
export const liveStatus = (doc: Content): 'published' | 'draft' | 'scheduled' =>
  doc.status === 'scheduled' && new Date(doc.publishedAt).getTime() <= Date.now() ? 'published' : doc.status;

const time = (v: unknown) => (v ? new Date(v as Date).getTime() : 0);
const versionOf = (doc: Doc, draft: DraftDoc | null) => `${time(doc.updatedAt)}-${time(draft?.updatedAt)}`;

export async function loadDoc(kind: Kind, id: ObjectId) {
  const d = await adminDb();
  const [doc, draft] = await Promise.all([
    d.collection<Doc>(kind).findOne({ _id: id }),
    d.collection<DraftDoc>('drafts').findOne({ _id: draftId(kind, id) })
  ]);
  if (!doc) throw new ApiError(404, kind === 'pages' ? 'This page was not found. It may have been deleted.' : 'This post was not found. It may have been deleted.');
  return { doc, draft, version: versionOf(doc, draft) };
}

type Save = { kind: Kind; id: ObjectId; user: User; base: unknown; force: boolean; status: Doc['status']; content: Content };

export async function saveDoc({ kind, id, user, base, force, status, content }: Save) {
  const d = await adminDb();
  const { doc, draft, version } = await loadDoc(kind, id);
  if (!force && base !== version) {
    const last = draft && time(draft.updatedAt) > time(doc.updatedAt) ? draft : doc;
    throw new ApiError(409, 'This was changed by someone else while you had it open.', { by: last.updatedBy || 'Someone', at: last.updatedAt });
  }
  await checkAddressFree(kind, id, content);

  const now = new Date(Math.max(Date.now(), time(doc.updatedAt) + 1));
  const stamp = { updatedAt: now, updatedBy: user.name };
  const wasLive = doc.status !== 'draft';
  const drafts = d.collection<DraftDoc>('drafts');

  if (status === 'draft' && wasLive) {
    await drafts.replaceOne({ _id: draftId(kind, id) }, { content, ...stamp }, { upsert: true });
  } else {
    const done = await d.collection<Doc>(kind).updateOne({ _id: id, updatedAt: doc.updatedAt }, { $set: { ...content, status, ...stamp } });
    if (!done.matchedCount) throw new ApiError(409, 'This was changed by someone else a moment ago.', { by: 'Someone', at: now });
    await drafts.deleteOne({ _id: draftId(kind, id) });
    const address = addressOf(kind, content);
    if (liveStatus(doc) === 'published' && addressOf(kind, doc) !== address) await moveAddress(addressOf(kind, doc), address);
    // A live page always wins over an old redirect from the same address.
    if (status !== 'draft') await d.collection('redirects').deleteMany({ from: address });
  }
  const action = status === 'draft' ? 'saved a draft of' : status === 'scheduled' ? 'scheduled' : 'published';
  await addRevision(user, { of: kind, ref: String(id), action, title: nameOf(kind, content), data: content });
  if (status !== 'draft') refreshSite();
  const saved = await loadDoc(kind, id);
  return { version: saved.version, status: liveStatus(saved.doc), hasDraft: !!saved.draft, updatedAt: now, publishedAt: saved.doc.publishedAt ?? null };
}

/** Throws away changes that are not on the website yet. */
export async function discardDraft(kind: Kind, id: ObjectId, user: User) {
  const { doc } = await loadDoc(kind, id);
  await (await adminDb()).collection<DraftDoc>('drafts').deleteOne({ _id: draftId(kind, id) });
  await addRevision(user, { of: kind, ref: String(id), action: 'dropped unpublished changes to', title: nameOf(kind, doc), data: contentOf(kind, doc) });
}

export async function unpublish(kind: Kind, id: ObjectId, user: User) {
  const { doc, draft } = await loadDoc(kind, id);
  if (kind === 'pages' && doc.path === '/') throw new ApiError(400, 'The homepage always stays on the website.');
  const content = draft?.content ?? contentOf(kind, doc);
  const d = await adminDb();
  await checkAddressFree(kind, id, content);
  await d.collection<Doc>(kind).updateOne({ _id: id }, { $set: { ...content, status: 'draft', updatedAt: new Date(), updatedBy: user.name } });
  await d.collection<DraftDoc>('drafts').deleteOne({ _id: draftId(kind, id) });
  await addRevision(user, { of: kind, ref: String(id), action: 'took off the website', title: nameOf(kind, doc), data: content });
  refreshSite();
}

export async function deleteDoc(kind: Kind, id: ObjectId, user: User) {
  const { doc } = await loadDoc(kind, id);
  if (kind === 'pages' && doc.path === '/') throw new ApiError(400, 'The homepage cannot be deleted.');
  const d = await adminDb();
  await d.collection<Doc>(kind).deleteOne({ _id: id });
  await d.collection<DraftDoc>('drafts').deleteOne({ _id: draftId(kind, id) });
  await addRevision(user, { of: kind, ref: String(id), action: 'deleted', title: nameOf(kind, doc), data: contentOf(kind, doc) });
  if (doc.status !== 'draft') refreshSite();
}

export async function createDoc(kind: Kind, content: Content, user: User) {
  await checkAddressFree(kind, null, content);
  const now = new Date();
  const d = await adminDb();
  const { insertedId } = await d.collection(kind).insertOne({ ...content, status: 'draft', createdAt: now, updatedAt: now, updatedBy: user.name });
  await addRevision(user, { of: kind, ref: String(insertedId), action: 'created', title: nameOf(kind, content), data: content });
  return { id: String(insertedId) };
}

const PAGE_KEYS: (keyof Page)[] = ['path', 'name', 'kind', 'sections', 'seo'];
const POST_KEYS: (keyof Post)[] = ['slug', 'title', 'excerpt', 'category', 'tone', 'icon', 'cover', 'coverAlt', 'takeaways', 'html', 'author', 'service', 'publishedAt', 'seo'];

/** Only the part an editor can change, without dates and status. */
export const contentOf = (kind: Kind, doc: Content): Content =>
  Object.fromEntries((kind === 'pages' ? PAGE_KEYS : POST_KEYS).filter((k) => doc[k] !== undefined).map((k) => [k, doc[k]]));

async function checkAddressFree(kind: Kind, id: ObjectId | null, content: Content) {
  const d = await adminDb();
  const key = kind === 'pages' ? 'path' : 'slug';
  const other = await d.collection(kind).findOne({ [key]: content[key], ...(id && { _id: { $ne: id } }) }, { projection: { name: 1, title: 1 } });
  if (other) throw new ApiError(400, `"${nameOf(kind, other)}" already uses this web address. Choose another one.`);
}
