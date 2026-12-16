import { randomBytes } from 'node:crypto';
import { route, readJson } from '@/lib/admin/api';
import { adminDb } from '@/lib/admin/db';
import { cleanPage } from '@/lib/admin/pages';
import { cleanPost } from '@/lib/admin/posts';

// Keeps the unsaved page for one hour, so the website can show it to whoever has the token.
export const POST = route(async ({ req }) => {
  const body = await readJson(req);
  const at = new Date();
  const content = body.kind === 'posts'
    ? { post: { ...cleanPost(body.content), status: 'published', updatedAt: at } }
    : { page: { ...cleanPage(body.content, body.content?.path === '/'), status: 'published', updatedAt: at } };
  const path = content.post ? `/blog/${content.post.slug}` : content.page!.path;
  const previews = (await adminDb()).collection<{ _id: string }>('previews');
  // The same token is used again while someone keeps typing, so old copies do not pile up.
  const old = typeof body.token === 'string' && /^[\w-]{32}$/.test(body.token) && (await previews.countDocuments({ _id: body.token })) ? body.token : '';
  const token = old || randomBytes(24).toString('base64url');
  await previews.replaceOne({ _id: token }, { path, ...content, at }, { upsert: true });
  return { token, path };
});
