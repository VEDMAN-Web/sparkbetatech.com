import { route } from '@/lib/admin/api';
import { adminDb } from '@/lib/admin/db';

// Pages and posts for the "where does it go" chooser.
export const GET = route(async () => {
  const d = await adminDb();
  const [pages, posts] = await Promise.all([
    d.collection('pages').find().sort({ path: 1 }).project({ _id: 0, name: 1, path: 1 }).toArray(),
    d.collection('posts').find().sort({ title: 1 }).project({ _id: 0, title: 1, slug: 1 }).toArray()
  ]);
  return { pages: pages.map((p) => ({ name: p.name, path: p.path })), posts: posts.map((p) => ({ name: p.title, path: `/blog/${p.slug}` })) };
});
