import { saveAiSite } from '@/lib/admin/ai-site';
import { readJson, route } from '@/lib/admin/api';

export const PUT = route(async ({ req, user }) => saveAiSite(await readJson(req), user));
