import { PasswordForm } from '@/components/admin/PasswordForm';
import { Top } from '@/components/admin/Shell';
import { requireUser, ROLE_NAME } from '@/lib/admin/auth';

export const metadata = { title: 'My login' };

export default async function AccountPage() {
  const user = await requireUser('any');
  return (
    <>
      <Top title="My login" help="Your own details and password." />
      <main className="body narrow">
        <section className="panel pad">
          <dl className="facts">
            <dt>Name</dt><dd>{user.name}</dd>
            <dt>Email</dt><dd>{user.email}</dd>
            <dt>Role</dt><dd>{ROLE_NAME[user.role]}</dd>
          </dl>
        </section>
        <PasswordForm />
      </main>
    </>
  );
}
