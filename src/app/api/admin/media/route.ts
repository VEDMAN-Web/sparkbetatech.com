import { route } from '@/lib/admin/api';
import { adminDb } from '@/lib/admin/db';
import { ApiError } from '@/lib/admin/errors';
import { addMedia, findMedia, MAX_BYTES } from '@/lib/admin/media';

export const GET = route(async ({ req }) => {
  const q = new URL(req.url).searchParams;
  const file = q.get('file');
  if (file) return { items: await (await adminDb()).collection('media').find({ file }).toArray() };
  return findMedia(q.get('q') ?? '', Math.max(1, Math.trunc(Number(q.get('page'))) || 1));
});

export const POST = route(async ({ req, user }) => {
  const size = Number(req.headers.get('content-length'));
  if (!size || size > MAX_BYTES + 100_000) throw new ApiError(413, 'This picture is larger than 12 MB. Choose a smaller one.');
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || !file.size) throw new ApiError(400, 'Choose a picture first.');
  return addMedia(file, form!.get('alt'), user);
});
