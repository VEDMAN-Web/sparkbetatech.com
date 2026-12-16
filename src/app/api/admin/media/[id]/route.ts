import { route, readJson } from '@/lib/admin/api';
import { adminDb, oid } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import { deleteMedia, setAlt, whereUsed } from '@/lib/admin/media';

export const GET = route(async ({ params }) => {
  const doc = await (await adminDb()).collection('media').findOne({ _id: oid(params.id) });
  if (!doc) throw new ApiError(404, 'This picture was not found.');
  return { used: await whereUsed(doc.file) };
});
export const PATCH = route(async ({ req, params, user }) => setAlt(oid(params.id), (await readJson(req)).alt, user));
export const DELETE = route(async ({ params, user }) => deleteMedia(oid(params.id), user));
