import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/admin/LoginForm';
import { getUser } from '@/lib/admin/auth';

export const metadata = { title: 'Log in' };

export default async function LoginPage() {
  if (await getUser()) redirect('/admin');
  return <main className="gate"><LoginForm /></main>;
}
