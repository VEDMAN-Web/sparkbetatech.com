import { route, readJson } from '@/lib/admin/api';
import { importRedirects } from '@/lib/admin/redirects';

export const POST = route(async ({ req, user }) => importRedirects(String((await readJson(req)).text ?? ''), user));
