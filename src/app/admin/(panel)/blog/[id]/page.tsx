import { notFound } from 'next/navigation';
import { PostEditor } from '@/components/admin/PostEditor';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, oid, plain } from '@/lib/admin/db';
import { contentOf, liveStatus, loadDoc } from '@/lib/admin/docs';
import { ApiError } from '@/lib/admin/errors';
import { getList } from '@/lib/admin/lists';
import { loadNaming } from '@/lib/admin/settings';

export const metadata = { title: 'Edit post' };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const { doc, draft, version } = await load(id);
  const [authors, categories] = await Promise.all([getList('authors'), (await adminDb()).collection('posts').distinct('category')]);
  return (
    <PostEditor
      start={{ id, version, status: liveStatus(doc), hasDraft: !!draft, content: plain(draft?.content ?? contentOf('posts', doc)) }}
      authors={authors.map((a) => ({ value: a.slug!, label: a.name }))} categories={categories.filter(Boolean)} siteUrl={process.env.SITE_URL || ''} naming={await loadNaming()}
    />
  );
}

const load = async (id: string) => {
  try { return await loadDoc('posts', oid(id)); } catch (err) { if (err instanceof ApiError) notFound(); throw err; }
};
