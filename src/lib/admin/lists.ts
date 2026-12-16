import 'server-only';
import type { ObjectId } from 'mongodb';
import { blankFor } from '@/cms/sections';
import { refreshSite } from '@/lib/refresh';
import { mayOpen, type User } from './auth';
import { cleanFields, cleanHref } from './clean';
import { adminDb, oid } from './db';
import { ApiError } from './errors';
import { LISTS, isListName, type ListName } from './list-defs';
import { addRevision } from './revisions';
import { slugify } from './slug';

export type ItemDoc = { _id: ObjectId; order?: number; hidden?: boolean; slug?: string; updatedAt?: Date; updatedBy?: string; [key: string]: any };

/** The list this person asked for, when their login includes it. */
export function listName(v: string, user: User): ListName {
  if (!isListName(v)) throw new ApiError(404, 'This list was not found.');
  if (!mayOpen(user.role, LISTS[v].careers ? 'careers' : 'website')) throw new ApiError(403, 'Your login does not include this.');
  return v;
}

const table = async (name: ListName) => (await adminDb()).collection<ItemDoc>(name);

export const getList = async (name: ListName) => (await table(name)).find().sort({ order: 1, _id: 1 }).toArray();

function cleanItem(name: ListName, input: unknown) {
  const def = LISTS[name];
  const item = { ...blankFor(def.fields), ...cleanFields(def.fields, input, def.label) } as Record<string, any>;
  if (name === 'testimonials') item.stars ||= 5;
  if (name === 'jobs') item.openings ||= 1;
  if (name === 'technologies') {
    if (!/^#([0-9a-f]{3}){1,2}$/i.test(item.colour)) throw new ApiError(400, 'Choose a logo colour, or write it like #61DAFB.');
    if (!/^[MmLlHhVvCcSsQqTtAaZz0-9eE\s,.+-]*$/.test(item.logo)) throw new ApiError(400, 'The logo drawing code can only be the outline of one drawing. Ask your developer for it.');
  }
  if (name === 'authors') for (const link of item.links) cleanHref(link, 'Profile links');
  return item;
}

export async function saveItem(name: ListName, id: ObjectId | null, body: Record<string, any>, user: User) {
  const t = await table(name);
  const def = LISTS[name];
  const item = cleanItem(name, body.item);
  const stamp = { updatedAt: new Date(), updatedBy: user.name };
  if (id) {
    const old = await t.findOne({ _id: id });
    if (!old) throw new ApiError(404, `This ${def.item} was not found. It may have been deleted.`);
    if (!body.force && body.base !== (old.updatedAt?.getTime() ?? 0)) {
      throw new ApiError(409, 'This was changed by someone else while you had it open.', { by: old.updatedBy || 'Someone', at: old.updatedAt });
    }
    await t.updateOne({ _id: id }, { $set: { ...item, ...stamp } });
  } else {
    const slug = def.slug && slugify(item[def.titleKey]);
    if (slug && (await t.findOne({ slug }))) throw new ApiError(400, `There is already a ${def.item} with this name.`);
    const last = await t.find().sort({ order: -1 }).limit(1).next();
    id = (await t.insertOne({ ...item, ...(slug && { slug }), order: (last?.order ?? -1) + 1, ...(name === 'jobs' && { createdAt: new Date() }), ...stamp } as ItemDoc)).insertedId;
  }
  await addRevision(user, { of: name, ref: String(id), action: `saved the ${def.item}`, title: item[def.titleKey], data: item });
  refreshSite();
  return { id: String(id) };
}

export async function setHidden(name: ListName, id: ObjectId, hidden: boolean, user: User) {
  const def = LISTS[name];
  if (!def.canHide) throw new ApiError(400, `A ${def.item} cannot be hidden.`);
  const doc = await (await table(name)).findOneAndUpdate({ _id: id }, { $set: { hidden, updatedAt: new Date(), updatedBy: user.name, ...(name === 'jobs' && !hidden && { createdAt: new Date() }) } });
  if (!doc) throw new ApiError(404, `This ${def.item} was not found.`);
  await addRevision(user, { of: name, ref: String(id), action: `${name === 'jobs' ? (hidden ? 'closed' : 'opened') : hidden ? 'hid' : 'showed'} the ${def.item}`, title: doc[def.titleKey] });
  refreshSite();
}

export async function deleteItem(name: ListName, id: ObjectId, user: User) {
  const t = await table(name);
  const def = LISTS[name];
  const doc = await t.findOne({ _id: id });
  if (!doc) throw new ApiError(404, `This ${def.item} was not found.`);
  if (name === 'authors') {
    const posts = await (await adminDb()).collection('posts').countDocuments({ author: doc.slug });
    if (posts) throw new ApiError(400, `${doc.name} is the author of ${posts} ${posts === 1 ? 'post' : 'posts'}. Choose another author there first.`);
  }
  await t.deleteOne({ _id: id });
  await addRevision(user, { of: name, ref: String(id), action: `deleted the ${def.item}`, title: doc[def.titleKey], data: doc });
  refreshSite();
}

export async function saveOrder(name: ListName, ids: unknown, user: User) {
  const t = await table(name);
  if (!Array.isArray(ids)) throw new ApiError(400, 'The new order was not complete.');
  const wanted = ids.map(oid);
  if (new Set(ids).size !== ids.length || (await t.countDocuments()) !== ids.length || (await t.countDocuments({ _id: { $in: wanted } })) !== ids.length) {
    throw new ApiError(409, 'Someone added or removed something in this list. Reload the page and try again.');
  }
  if (wanted.length) await t.bulkWrite(wanted.map((_id, order) => ({ updateOne: { filter: { _id }, update: { $set: { order } } } })));
  await addRevision(user, { of: name, ref: 'order', action: 'changed the order of', title: LISTS[name].label, data: ids });
  refreshSite();
}
