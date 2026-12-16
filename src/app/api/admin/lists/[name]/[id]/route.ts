import { route, readJson } from '@/lib/admin/api';
import { oid } from '@/lib/admin/db';
import { deleteItem, listName, saveItem, setHidden } from '@/lib/admin/lists';

export const PUT = route(async ({ req, params, user }) => saveItem(listName(params.name, user), oid(params.id), await readJson(req), user), { area: 'any' });
export const PATCH = route(async ({ req, params, user }) => setHidden(listName(params.name, user), oid(params.id), (await readJson(req)).hidden === true, user), { area: 'any' });
export const DELETE = route(async ({ params, user }) => deleteItem(listName(params.name, user), oid(params.id), user), { area: 'any' });
