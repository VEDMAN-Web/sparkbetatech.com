import { route, readJson } from '@/lib/admin/api';
import { listName, saveItem, saveOrder } from '@/lib/admin/lists';

export const POST = route(async ({ req, params, user }) => saveItem(listName(params.name), null, await readJson(req), user));
export const PUT = route(async ({ req, params, user }) => saveOrder(listName(params.name), (await readJson(req)).ids, user));
