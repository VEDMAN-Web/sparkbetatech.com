import { route } from '@/lib/admin/api';
import { adminDb } from '@/lib/admin/db';

// Pages and posts for the "where does it go" chooser.
export const GET = route(async () => {
  const d = await adminDb();
  const [pages, posts, jobs] = await Promise.all([
    d.collection('pages').find().sort({ path: 1 }).project({ _id: 0, name: 1, path: 1 }).toArray(),
    d.collection('posts').find().sort({ title: 1 }).project({ _id: 0, title: 1, slug: 1 }).toArray(),
    d.collection('jobs').find({ hidden: { $ne: true } }).sort({ order: 1 }).project({ _id: 0, title: 1, slug: 1 }).toArray()
  ]);
  return { pages: [...pages.map((p) => ({ name: p.name, path: p.path })), ...jobs.map((j) => ({ name: `Job: ${j.title}`, path: `/careers/${j.slug}` }))], posts: posts.map((p) => ({ name: p.title, path: `/blog/${p.slug}` })) };
});
