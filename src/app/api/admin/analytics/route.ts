import { readJson, route, str } from '@/lib/admin/api';
import { ApiError } from '@/lib/admin/errors';
import { gaReport, gaStatus, saveGaKey } from '@/lib/admin/ga';
import { placeOf } from '@/lib/admin/places';
import { addRevision } from '@/lib/admin/revisions';

const PERIODS = [7, 28, 90];

/** Users of the apps and visitors of the websites: all of them, or one with ?place=. */
export const GET = route(async ({ req }) => {
  const query = new URL(req.url).searchParams, place = query.get('place') ?? undefined;
  if (place && !placeOf(place)) throw new ApiError(404, 'This app or website was not found.');
  const status = await gaStatus();
  if (!status.ready) return { ...status, report: null };
  const asked = Number(query.get('days'));
  return { ...status, report: await gaReport(PERIODS.includes(asked) ? asked : 7, place) };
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
