import { route } from '@/lib/admin/api';
import { countNewApplications } from '@/lib/admin/applications';
import { mayOpen } from '@/lib/admin/auth';
import { countNewLeads } from '@/lib/admin/leads';

/** The new enquiries and applications behind the numbers in the menu. The open panel asks for them every 30 seconds. */
export const GET = route(async ({ user }) => {
  const [Enquiries, Careers] = await Promise.all([mayOpen(user.role, 'website') ? countNewLeads() : 0, mayOpen(user.role, 'careers') ? countNewApplications() : 0]);
  return { Enquiries, Careers };
}, { area: 'any' });
