import { notFound } from 'next/navigation';
import { ObjectId } from 'mongodb';
import { ApplicationDetail } from '@/components/admin/ApplicationDetail';
import type { ApplicationDoc } from '@/lib/admin/applications';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, plain } from '@/lib/admin/db';

export const metadata = { title: 'Application' };

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser('careers');
  const { id } = await params;
  const doc = /^[0-9a-f]{24}$/.test(id) ? await (await adminDb()).collection<ApplicationDoc>('applications').findOne({ _id: new ObjectId(id) }) : null;
  if (!doc) notFound();
  return <ApplicationDetail a={plain(doc)} />;
}
