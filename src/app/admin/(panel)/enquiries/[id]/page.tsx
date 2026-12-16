import { notFound } from 'next/navigation';
import { LeadDetail } from '@/components/admin/LeadDetail';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, plain } from '@/lib/admin/db';
import { ObjectId } from 'mongodb';
import type { LeadDoc } from '@/lib/admin/leads';

export const metadata = { title: 'Enquiry' };

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const lead = /^[0-9a-f]{24}$/.test(id) ? await (await adminDb()).collection<LeadDoc>('leads').findOne({ _id: new ObjectId(id) }) : null;
  if (!lead) notFound();
  return <LeadDetail lead={plain(lead)} canDelete={user.role === 'owner'} />;
}
