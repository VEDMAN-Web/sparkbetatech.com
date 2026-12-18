import { readJson, route, str } from '@/lib/admin/api';
import { ApiError } from '@/lib/admin/errors';
import { GA_SITES, gaReport, gaStatus, saveGaKey } from '@/lib/admin/ga';
import { addRevision } from '@/lib/admin/revisions';

const PERIODS = [7, 28, 90];

/** Visitors of the three websites from Google Analytics. */
export const GET = route(async ({ req }) => {
  const status = await gaStatus();
  const sites = GA_SITES.map(({ key, name, host, colour }) => ({ key, name, host, colour }));
  if (!status.ready) return { ...status, sites, report: null };
  const asked = Number(new URL(req.url).searchParams.get('days'));
  return { ...status, sites, report: await gaReport(PERIODS.includes(asked) ? asked : 7) };
});

/** The owner uploads the key file of the service account. */
export const PUT = route(async ({ req, user }) => {
  const body = await readJson(req);
  const text = typeof body.file === 'string' ? body.file.slice(0, 20_000) : '';
  if (!text) throw new ApiError(400, 'Pick the key file first.');
  const email = await saveGaKey(text);
  await addRevision(user, { of: 'ga', ref: 'ga', action: 'saved', title: 'Google Analytics key' });
  return { email: str(email) };
}, { owner: true });
