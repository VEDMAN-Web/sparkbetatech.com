import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { Shell } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';
import { countNewLeads } from '@/lib/admin/leads';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const [newLeads, jar] = await Promise.all([countNewLeads(), cookies()]);
  return (
    <Shell user={{ name: user.name, role: user.role }} newLeads={newLeads} siteUrl={process.env.SITE_URL || '/'} startMini={jar.get('admin_menu')?.value === 'mini'}>
      {children}
    </Shell>
  );
}
