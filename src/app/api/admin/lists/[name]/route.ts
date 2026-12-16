import { route, readJson } from '@/lib/admin/api';
import { listName, saveItem, saveOrder } from '@/lib/admin/lists';

export const POST = route(async ({ req, params, user }) => saveItem(listName(params.name, user), null, await readJson(req), user), { area: 'any' });
export const PUT = route(async ({ req, params, user }) => saveOrder(listName(params.name, user), (await readJson(req)).ids, user), { area: 'any' });
