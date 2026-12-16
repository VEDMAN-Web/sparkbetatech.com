import { notFound } from 'next/navigation';
import { PageEditor } from '@/components/admin/PageEditor';
import { requireUser } from '@/lib/admin/auth';
import { oid, plain } from '@/lib/admin/db';
import { contentOf, liveStatus, loadDoc } from '@/lib/admin/docs';
import { ApiError } from '@/lib/admin/errors';
import { loadNaming } from '@/lib/admin/settings';

export const metadata = { title: 'Edit page' };

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const { doc, draft, version } = await load(id);
  return <PageEditor start={{ id, version, status: liveStatus(doc), hasDraft: !!draft, content: plain(draft?.content ?? contentOf('pages', doc)) }} siteUrl={process.env.SITE_URL || ''} naming={await loadNaming()} />;
}

const load = async (id: string) => {
  try { return await loadDoc('pages', oid(id)); } catch (err) { if (err instanceof ApiError) notFound(); throw err; }
};
