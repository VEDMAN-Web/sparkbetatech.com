import { route, readJson } from '@/lib/admin/api';
import { oid } from '@/lib/admin/db';
import { deleteLead, updateLead } from '@/lib/admin/leads';

export const PATCH = route(async ({ req, params, user }) => updateLead(oid(params.id), await readJson(req), user));
export const DELETE = route(async ({ params, user }) => deleteLead(oid(params.id), user), { owner: true });
