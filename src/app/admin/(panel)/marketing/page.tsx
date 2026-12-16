import { Marketing } from '@/components/admin/Marketing';
import { requireUser } from '@/lib/admin/auth';

export const metadata = { title: 'Marketing' };

export default async function MarketingPage() {
  await requireUser();
  return <Marketing />;
}
