import { RedirectsEditor } from '@/components/admin/RedirectsEditor';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, plain } from '@/lib/admin/db';
import type { RedirectDoc } from '@/lib/admin/redirects';

export const metadata = { title: 'Redirects' };

export default async function RedirectsPage() {
  await requireUser();
  const rows = await (await adminDb()).collection<RedirectDoc>('redirects').find().sort({ updatedAt: -1, from: 1 }).toArray();
  return <RedirectsEditor rows={plain(rows)} />;
}
