import { PasswordForm } from '@/components/admin/PasswordForm';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';

export const metadata = { title: 'My login' };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <Top title="My login" help="Your own details and password." />
      <main className="body narrow">
        <section className="panel pad">
          <dl className="facts">
            <dt>Name</dt><dd>{user.name}</dd>
            <dt>Email</dt><dd>{user.email}</dd>
            <dt>Role</dt><dd>{user.role === 'owner' ? 'Owner' : 'Editor'}</dd>
          </dl>
        </section>
        <PasswordForm />
      </main>
    </>
  );
}
