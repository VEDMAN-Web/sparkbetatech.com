import { GoogleAnalytics } from '@/components/admin/GoogleAnalytics';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';

export const metadata = { title: 'Google Analytics' };

export default async function AnalyticsPage() {
  const user = await requireUser();
  return (
    <>
      <Top title="Google Analytics" help="Visitors of sparkbetatech.com, videos.sparkbetatech.com and jewellery.sparkbetatech.com, read from Google Analytics. The numbers can be a few minutes behind." />
      <main className="body"><GoogleAnalytics owner={user.role === 'owner'} /></main>
    </>
  );
}
