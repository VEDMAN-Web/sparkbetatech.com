import { route, readJson } from '@/lib/admin/api';
import { saveSettings } from '@/lib/admin/settings';

export const PUT = route(async ({ req, user }) => saveSettings(await readJson(req), user));
