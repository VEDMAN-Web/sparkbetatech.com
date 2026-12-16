import { route, readJson } from '@/lib/admin/api';
import { addMember } from '@/lib/admin/users';

export const POST = route(async ({ req, user }) => addMember(await readJson(req), user), { owner: true });
