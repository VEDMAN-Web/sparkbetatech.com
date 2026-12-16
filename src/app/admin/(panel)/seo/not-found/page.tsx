import { NotFoundList } from '@/components/admin/NotFoundList';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, plain } from '@/lib/admin/db';

export const metadata = { title: 'Not found' };

export default async function NotFoundLogPage() {
  await requireUser();
  const rows = await (await adminDb()).collection<{ _id: string }>('notfound').find().sort({ hits: -1, last: -1 }).limit(200).toArray();
  return <NotFoundList rows={plain(rows)} />;
}
