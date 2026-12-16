import 'server-only';
import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ObjectId } from 'mongodb';
import sharp from 'sharp';
import type { Media } from '@/cms/types';
import { refreshSite } from '@/lib/refresh';
import type { User } from './auth';
import { str } from './api';
import { adminDb, contains } from './db';
import { ApiError } from './errors';
import { addRevision } from './revisions';

export type MediaDoc = Omit<Media, '_id'> & { _id: ObjectId };
export const MAX_BYTES = 12 * 1024 * 1024;
const PER_PAGE = 48;

export const FILE_NAME = /^[a-f0-9]{24}\.webp$/;
export const uploadPath = (file: string) => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || './uploads', file);

const table = async () => (await adminDb()).collection<MediaDoc>('media');

export async function findMedia(q: string, page: number) {
  const t = await table();
  const filter = q ? { $or: [{ name: contains(q) }, { alt: contains(q) }] } : {};
  const [items, total] = await Promise.all([t.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * PER_PAGE).limit(PER_PAGE).toArray(), t.countDocuments(filter)]);
  return { items, total, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
}

export async function addMedia(file: File, alt: unknown, user: User) {
  if (file.size > MAX_BYTES) throw new ApiError(413, 'This picture is larger than 12 MB. Choose a smaller one.');
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 80_000_000 });
  const info = await image.metadata().catch(() => null);
  // The real content decides, not the file name.
  const allowed = info && (['jpeg', 'png', 'webp'].includes(info.format) || (info.format === 'heif' && info.compression === 'av1'));
  if (!allowed) throw new ApiError(400, 'Only JPG, PNG, WebP and AVIF pictures can be uploaded.');
  const { data, info: out } = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true })
    .catch(() => { throw new ApiError(400, 'This picture is damaged and could not be read. Try another one.'); });

  const name = `${randomBytes(12).toString('hex')}.webp`;
  await mkdir(path.dirname(uploadPath(name)), { recursive: true });
  await writeFile(uploadPath(name), data);
  const doc: MediaDoc = { _id: new ObjectId(), file: name, name: str(file.name, 160), alt: str(alt, 300), width: out.width, height: out.height, bytes: data.length, type: 'image/webp', createdAt: new Date(), by: user.name };
  await (await table()).insertOne(doc);
  await addRevision(user, { of: 'media', ref: String(doc._id), action: 'uploaded the picture', title: doc.name });
  return doc;
}

export async function setAlt(id: ObjectId, alt: unknown, user: User) {
  const doc = await (await table()).findOneAndUpdate({ _id: id }, { $set: { alt: str(alt, 300) } });
  if (!doc) throw new ApiError(404, 'This picture was not found.');
  await addRevision(user, { of: 'media', ref: String(id), action: 'described the picture', title: doc.name });
  refreshSite();
}

const PLACES: [string, string, string][] = [
  ['pages', 'name', 'Page'], ['posts', 'title', 'Blog post'], ['services', 'name', 'Service'], ['projects', 'name', 'Project'], ['authors', 'name', 'Author'], ['settings', '', 'Settings']
];

/** Every place that shows this picture, also in changes that are not published yet. */
export async function whereUsed(file: string) {
  const d = await adminDb();
  const found: string[] = [];
  for (const [coll, key, label] of PLACES) {
    for (const doc of await d.collection(coll).find().toArray()) if (JSON.stringify(doc).includes(file)) found.push(key ? `${label}: ${doc[key]}` : label);
  }
  for (const doc of await d.collection('drafts').find().toArray()) if (JSON.stringify(doc).includes(file)) found.push(`Unpublished changes: ${doc.content.name ?? doc.content.title}`);
  return found;
}

export async function deleteMedia(id: ObjectId, user: User) {
  const t = await table();
  const doc = await t.findOne({ _id: id });
  if (!doc) throw new ApiError(404, 'This picture was not found.');
  const used = await whereUsed(doc.file);
  if (used.length) throw new ApiError(400, 'This picture is still used. Remove it there first.', { used });
  await t.deleteOne({ _id: id });
  await unlink(uploadPath(doc.file)).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e; });
  await addRevision(user, { of: 'media', ref: String(id), action: 'deleted the picture', title: doc.name });
}
