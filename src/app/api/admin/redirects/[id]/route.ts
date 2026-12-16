import { route, readJson } from '@/lib/admin/api';
import { oid } from '@/lib/admin/db';
import { deleteRedirect, saveRedirect } from '@/lib/admin/redirects';

export const PUT = route(async ({ req, params, user }) => saveRedirect(await readJson(req), oid(params.id), user));
export const DELETE = route(async ({ params, user }) => deleteRedirect(oid(params.id), user));
