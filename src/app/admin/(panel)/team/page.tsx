import { Top } from '@/components/admin/Shell';
import { TeamEditor } from '@/components/admin/TeamEditor';
import { Activity } from '@/components/admin/Activity';
import { requireUser } from '@/lib/admin/auth';
import { plain } from '@/lib/admin/db';
import { recentActivity } from '@/lib/admin/revisions';
import { listUsers } from '@/lib/admin/users';

export const metadata = { title: 'Team' };

export default async function TeamPage() {
  const user = await requireUser();
  if (user.role !== 'owner') {
    return (
      <>
        <Top title="Team" />
        <main className="body"><p className="panel empty">Only the owner can open this screen.</p></main>
      </>
    );
  }
  const [users, activity] = await Promise.all([listUsers(), recentActivity(40)]);
  return <TeamEditor users={plain(users)} me={user.id}><Activity title="What changed lately" items={activity} /></TeamEditor>;
}
