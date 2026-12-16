import { route, readJson } from '@/lib/admin/api';
import { saveRedirect } from '@/lib/admin/redirects';

export const POST = route(async ({ req, user }) => saveRedirect(await readJson(req), null, user));
