import Link from 'next/link';
import { Activity } from '@/components/admin/Activity';
import { Help } from '@/components/admin/Help';
import { LeadPill } from '@/components/admin/LeadPill';
import { GaSummary } from '@/components/admin/GaSummary';
import { VisitorSummary } from '@/components/admin/VisitorSummary';
import { MarketingSummary } from '@/components/admin/MarketingSummary';
import { NewDocButton } from '@/components/admin/NewDoc';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';
import { adminDb } from '@/lib/admin/db';
import { formatTime } from '@/lib/admin/format';
import { findLeads } from '@/lib/admin/leads';
import { recentActivity } from '@/lib/admin/revisions';
import { seoOverview } from '@/lib/admin/seo';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await requireUser();
  const d = await adminDb();
  const [leads, activity, seo, waiting, scheduled] = await Promise.all([
    findLeads('', '', 1),
    recentActivity(6, { of: { $in: ['pages', 'posts'] } }),
    seoOverview(),
    d.collection('drafts').countDocuments(),
    d.collection('posts').find({ status: 'scheduled', publishedAt: { $gt: new Date() } }, { projection: { title: 1, publishedAt: 1 } }).sort({ publishedAt: 1 }).toArray()
  ]);
  const tiles = [
    { label: 'New enquiries', value: leads.counts.new ?? 0, href: '/admin/enquiries?status=new' },
    { label: 'Changes waiting to publish', value: waiting, href: '/admin/pages' },
    { label: 'Scheduled posts', value: scheduled.length, href: '/admin/blog?status=scheduled' },
    { label: 'Pages to fix for Google', value: seo.filter((r) => r.problems.length).length, href: '/admin/seo' }
  ];
  return (
    <>
      <Top title={`Hello ${user.name.split(' ')[0]}`}>
        <Link className="btn only-wide" href="/admin/media">Add pictures</Link>
        <NewDocButton kind="posts" />
      </Top>
      <main className="body">
        <section className="stats" aria-label="Today">
          {tiles.map((t) => <Link key={t.label} className="panel stat" href={t.href}><span className="muted small">{t.label}</span><b>{t.value}</b></Link>)}
        </section>
        <GaSummary />
        <VisitorSummary />
        <MarketingSummary />
        <div className="cols">
          <section className="panel">
            <div className="panel-head"><h2>Latest enquiries</h2><Link className="btn sm" href="/admin/enquiries">See all</Link></div>
            {leads.items.length ? (
              <ul className="feed">
                {leads.items.slice(0, 6).map((l) => (
                  <li key={String(l._id)}><Link className="grow cut" href={`/admin/enquiries/${l._id}`}>{l.name}</Link><LeadPill status={l.status} /><time>{formatTime(l.createdAt)}</time></li>
                ))}
              </ul>
            ) : <p className="empty">No enquiries yet.</p>}
          </section>
          <Activity title="Last edited" items={activity} />
        </div>
        {scheduled.length > 0 && (
          <section className="panel">
            <div className="panel-head"><h2>Posts coming up <Help text="These go on the website by themselves at the time you chose." /></h2></div>
            <ul className="feed">{scheduled.map((p) => <li key={String(p._id)}><Link className="grow cut" href={`/admin/blog/${p._id}`}>{p.title}</Link><time>{formatTime(p.publishedAt)}</time></li>)}</ul>
          </section>
        )}
      </main>
    </>
  );
}
