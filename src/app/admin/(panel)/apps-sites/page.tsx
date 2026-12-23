import { Overview } from '@/components/admin/AppsSites';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';

export const metadata = { title: 'Apps & Sites' };

export default async function AppsSitesPage() {
  const user = await requireUser();
  return (
    <>
      <Top title="Apps & Sites" help="All your apps and websites on one screen. Click a name, here or in the left menu, to see everything about it. The numbers come from Google and can be a few minutes behind." />
      <main className="body wide"><Overview owner={user.role === 'owner'} /></main>
    </>
  );
}
