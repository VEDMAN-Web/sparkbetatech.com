import { route, readJson } from '@/lib/admin/api';
import { oid } from '@/lib/admin/db';
import { updateMember } from '@/lib/admin/users';

export const PATCH = route(async ({ req, params, user }) => updateMember(oid(params.id), await readJson(req), user), { owner: true });
