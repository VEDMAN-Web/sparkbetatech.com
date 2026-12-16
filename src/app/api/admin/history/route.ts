import { route } from '@/lib/admin/api';
import { adminDb, oid } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import type { RevisionDoc } from '@/lib/admin/revisions';
import { forUser } from '@/lib/admin/settings';

// Versions of one page, post or the settings. With "id" it answers the content of one version.
export const GET = route(async ({ req, user }) => {
  const q = new URL(req.url).searchParams;
  const of = q.get('of') ?? '';
  const ref = q.get('ref') ?? '';
  if (!['pages', 'posts', 'settings'].includes(of)) throw new ApiError(404, 'There is no history for this.');
  const revisions = (await adminDb()).collection<RevisionDoc>('revisions');
  const id = q.get('id');
  if (!id) return revisions.find({ of, ref, data: { $ne: null } }, { projection: { data: 0 } }).sort({ at: -1, _id: -1 }).toArray();
  const version = await revisions.findOne({ _id: oid(id), of, ref });
  if (!version?.data) throw new ApiError(404, 'This version was not found.');
  return { data: of === 'settings' ? forUser(version.data, user) : version.data };
});
