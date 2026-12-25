import Link from 'next/link';
import { LeadPill } from '@/components/admin/LeadPill';
import { GaSummary } from '@/components/admin/GaSummary';
import { MarketingSummary } from '@/components/admin/MarketingSummary';
import { Top } from '@/components/admin/Shell';
import { countNewApplications } from '@/lib/admin/applications';
import { mayOpen, requireUser } from '@/lib/admin/auth';
import { formatTime } from '@/lib/admin/format';
import { findLeads } from '@/lib/admin/leads';

export const metadata = { title: 'Dashboard' };

/** Only what needs attention: new enquiries and applications, visitors and ads. */
export default async function DashboardPage() {
  const user = await requireUser();
  const hiring = mayOpen(user.role, 'careers');
  const [leads, applications] = await Promise.all([findLeads('', '', 1), hiring ? countNewApplications() : 0]);
  const tiles = [
    { label: 'New enquiries', value: leads.counts.new ?? 0, href: '/admin/enquiries?status=new' },
    ...(hiring ? [{ label: 'New job applications', value: applications, href: '/admin/careers/applications' }] : [])
  ];
  return (
    <>
      <Top title={`Hello ${user.name.split(' ')[0]}`} />
      <main className="body">
        <section className="stats" aria-label="Today" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}>
          {tiles.map((t) => <Link prefetch={false} key={t.label} className="panel stat" href={t.href}><span className="muted small">{t.label}</span><b>{t.value}</b></Link>)}
        </section>
        <GaSummary />
        <MarketingSummary />
        <section className="panel">
          <div className="panel-head"><h2>Latest enquiries</h2><Link prefetch={false} className="btn sm" href="/admin/enquiries">See all</Link></div>
          {leads.items.length ? (
            <ul className="feed">
              {leads.items.slice(0, 6).map((l) => (
                <li key={String(l._id)}><Link prefetch={false} className="grow cut" href={`/admin/enquiries/${l._id}`}>{l.name}</Link><LeadPill status={l.status} /><time>{formatTime(l.createdAt)}</time></li>
              ))}
            </ul>
          ) : <p className="empty">No enquiries yet.</p>}
        </section>
      </main>
    </>
  );
}
