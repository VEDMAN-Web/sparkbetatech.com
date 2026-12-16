import { route, readJson } from '@/lib/admin/api';
import { deleteApplication, updateApplication } from '@/lib/admin/applications';
import { oid } from '@/lib/admin/db';

export const PATCH = route(async ({ req, params, user }) => updateApplication(oid(params.id), await readJson(req), user), { area: 'careers' });
export const DELETE = route(async ({ params, user }) => deleteApplication(oid(params.id), user), { area: 'careers' });
