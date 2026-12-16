import Link from 'next/link';
import { SetupForm } from '@/components/admin/LoginForm';
import { adminDb } from '@/lib/admin/db';
import { sameText } from '@/lib/admin/password';

export const metadata = { title: 'First login' };

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const secret = process.env.SETUP_TOKEN || '';
  const valid = typeof token === 'string' && !!secret && sameText(token, secret) && (await (await adminDb()).collection('users').countDocuments()) === 0;
  return (
    <main className="gate">
      {valid ? <SetupForm token={token} /> : (
        <div className="panel">
          <img src="/admin/logo.svg" alt="SparkBeta Tech" width={161} height={44} />
          <h1>This link does not work any more</h1>
          <p className="muted">The first login can be made only once. If you already have a login, use it here.</p>
          <Link className="btn main" href="/admin/login">Go to log in</Link>
        </div>
      )}
    </main>
  );
}
