import 'server-only';
import type { ObjectId } from 'mongodb';
import type { Redirect } from '@/cms/types';
import { refreshSite } from '@/lib/refresh';
import type { User } from './auth';
import { cleanHref } from './clean';
import { adminDb } from './db';
import { ApiError } from './errors';
import { addRevision } from './revisions';

export type RedirectDoc = Omit<Redirect, '_id'> & { _id: ObjectId };
const table = async () => (await adminDb()).collection<RedirectDoc>('redirects');

/** Old addresses are kept without the website name, without a slash at the end and in small letters. */
export function cleanFrom(v: unknown) {
  let from = String(v ?? '').trim().slice(0, 500);
  try { from = new URL(from).pathname; } catch { /* already only a path */ }
  from = from.split(/[?#]/)[0].toLowerCase();
  if (from.length > 1) from = from.replace(/\/+$/, '');
  if (!/^\/(?![/\\])[^\s\\]*$/.test(from) || from === '/') throw new ApiError(400, 'The old address must start with / and cannot be the homepage, for example /old-page.');
  return from;
}

const samePath = (href: string) => (href.startsWith('/') ? href.split(/[?#]/)[0].replace(/(.)\/+$/, '$1').toLowerCase() : null);

export function cleanRedirect(input: Record<string, unknown>) {
  const from = cleanFrom(input.from);
  const code = Number(input.code) || 301;
  if (code !== 301 && code !== 302 && code !== 410) throw new ApiError(400, 'Choose moved for good, moved for now, or gone.');
  const to = code === 410 ? '' : cleanHref(input.to, 'New address');
  if (code !== 410 && (!to || to.startsWith('#'))) throw new ApiError(400, 'Choose where visitors should go.');
  return { from, to, code: code as Redirect['code'], note: String(input.note ?? '').trim().slice(0, 300) };
}

async function checkRedirect(r: ReturnType<typeof cleanRedirect>, id: ObjectId | null) {
  const d = await adminDb();
  const live = r.from.startsWith('/blog/')
    ? await d.collection('posts').findOne({ slug: r.from.slice(6), status: { $ne: 'draft' } })
    : await d.collection('pages').findOne({ path: r.from, status: 'published' });
  if (live) throw new ApiError(400, `${r.from} is a page on the website now. Delete or unpublish that page first.`);

  const others = await d.collection<RedirectDoc>('redirects').find(id ? { _id: { $ne: id } } : {}).toArray();
  const byFrom = new Map(others.map((x) => [x.from, x]));
  if (byFrom.has(r.from)) throw new ApiError(400, `There is already a redirect for ${r.from}.`);
  // Follow the path a visitor would take. Coming back to the start is a loop.
  let step = samePath(r.to);
  for (const seen = new Set<string>(); step && !seen.has(step); step = samePath(byFrom.get(step)?.to ?? '')) {
    if (step === r.from) throw new ApiError(400, `This would send visitors round in a circle back to ${r.from}.`);
    seen.add(step);
  }
}

const describe = (r: { from: string; to: string }) => `${r.from} to ${r.to || 'gone'}`;

export async function saveRedirect(input: Record<string, unknown>, id: ObjectId | null, user: User) {
  const r = cleanRedirect(input);
  await checkRedirect(r, id);
  const t = await table();
  const set = { ...r, updatedAt: new Date() };
  if (id) {
    const done = await t.updateOne({ _id: id }, { $set: set });
    if (!done.matchedCount) throw new ApiError(404, 'This redirect was not found.');
  } else {
    id = (await t.insertOne({ ...set, hits: 0 } as RedirectDoc)).insertedId;
  }
  await (await adminDb()).collection<{ _id: string }>('notfound').deleteMany({ _id: { $in: [r.from, `${r.from}/`] } });
  await addRevision(user, { of: 'redirects', ref: String(id), action: 'saved the redirect', title: describe(r), data: r });
  refreshSite();
}

export async function deleteRedirect(id: ObjectId, user: User) {
  const gone = await (await table()).findOneAndDelete({ _id: id });
  if (!gone) throw new ApiError(404, 'This redirect was not found.');
  await addRevision(user, { of: 'redirects', ref: String(id), action: 'deleted the redirect', title: describe(gone), data: gone });
  refreshSite();
}

/** Used when a page on the website gets a new address. Older redirects keep pointing straight at the page. */
export async function moveAddress(from: string, to: string) {
  const t = await table();
  const updatedAt = new Date();
  await t.deleteMany({ from: { $in: [from, to] } });
  await t.updateMany({ to: from }, { $set: { to, updatedAt } });
  await t.insertOne({ from, to, code: 301, note: 'Added when the address was changed', hits: 0, updatedAt } as RedirectDoc);
}

function splitCsvLine(line: string) {
  const cells = line.match(/("(?:[^"]|"")*"|[^,;\t]*)(?:[,;\t]|$)/g) ?? [];
  return cells.map((c) => c.replace(/[,;\t]$/, '').trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"'));
}

export async function importRedirects(text: string, user: User) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length > 2000) throw new ApiError(400, 'Import up to 2,000 rows at a time.');
  const problems: string[] = [];
  let added = 0;
  for (const [i, line] of lines.entries()) {
    const [from, to, code, note] = splitCsvLine(line);
    if (i === 0 && /^(from|old)/i.test(from)) continue;
    try {
      await saveRedirect({ from, to, code: code || 301, note }, null, user);
      added++;
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      problems.push(`Row ${i + 1}: ${err.message}`);
    }
  }
  return { added, problems };
}
