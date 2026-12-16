import type { ReactNode } from 'react';
import { cookies } from 'next/headers';
import { Shell } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';
import { countNewLeads } from '@/lib/admin/leads';
import { countNewApplications } from '@/lib/admin/applications';

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await requireUser('any');
  const [newLeads, newApplications, jar] = await Promise.all([countNewLeads(), countNewApplications(), cookies()]);
  return (
    <Shell user={{ name: user.name, role: user.role }} news={{ Enquiries: newLeads, Careers: newApplications }} siteUrl={process.env.SITE_URL || '/'} startMini={jar.get('admin_menu')?.value === 'mini'}>
      {children}
    </Shell>
  );
}
