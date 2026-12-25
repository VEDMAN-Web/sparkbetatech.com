import Link from 'next/link';
import { Help } from '@/components/admin/Help';
import { count } from '@/components/admin/marketing-format';
import { Top } from '@/components/admin/Shell';
import { VisitorChart } from '@/components/admin/VisitorChart';
import { VisitorSummary } from '@/components/admin/VisitorSummary';
import { requireUser } from '@/lib/admin/auth';
import { visitReport, type Row } from '@/lib/admin/visits';

export const metadata = { title: 'Visitors' };
const PERIODS = [7, 30, 90];
const land = new Intl.DisplayNames('en', { type: 'region' });

export default async function VisitorsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireUser();
  const asked = Number((await searchParams).days);
  const days = PERIODS.includes(asked) ? asked : 7;
  const r = await visitReport(days);
  const change = r.before.people ? Math.round(((r.now.people - r.before.people) / r.before.people) * 100) : null;
  const facts: [string, string, string?][] = [
    ['People', count(r.now.people), change === null ? undefined : `${change >= 0 ? '+' : ''}${change}% against the ${days} days before`],
    ['Pages opened', count(r.now.views), r.now.people ? `${(r.now.views / r.now.people).toFixed(1)} for each person` : undefined],
    ['Enquiries', count(r.enquiries), r.now.people ? `${((r.enquiries / r.now.people) * 100).toFixed(1)}% of the people` : undefined],
    ['Job applications', count(r.applications)]
  ];
  return (
    <>
      <Top title="Visitors" help="How many people open the website, what they read and where they come from. No cookies are used." />
      <main className="body">
        <VisitorSummary link={false} />
        <nav className="tabs" aria-label="Period">{PERIODS.map((d) => <Link prefetch={false} key={d} href={`/admin/visitors?days=${d}`} aria-current={d === days ? 'page' : undefined}>Last {d} days</Link>)}</nav>
        <section className="stats">{facts.map(([label, value, more]) => <div key={label} className="panel stat"><span className="muted small">{label}</span><b>{value}</b>{more && <span className="muted small">{more}</span>}</div>)}</section>
        <VisitorChart points={r.chart} />
        <div className="cols">
          <List title="Pages they opened" help="How many different people opened each page." rows={r.pages} all={r.now.people} name={(p) => (p === '/' ? 'Homepage' : p)} />
          <List title="Where they came from" help="The website, app or campaign that brought them. Links you share can carry a name: add ?utm_source=instagram to the end of the link." rows={r.sources} all={r.now.people} />
          <List title="Countries" help="Shown when the visit comes through Cloudflare." rows={r.countries} all={r.now.people} name={(c) => land.of(c) ?? c} />
          <List title="Phone or computer" rows={r.devices} all={r.now.people} />
        </div>
      </main>
    </>
  );
}

function List({ title, help, rows, all, name = (x) => x }: { title: string; help?: string; rows: Row[]; all: number; name?: (x: string) => string }) {
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title} <Help text={help} /></h2></div>
      {rows.length ? <ul className="bars">{rows.map((r) => <li key={r.name}><i style={{ width: `${Math.max(2, (r.people / Math.max(all, 1)) * 100)}%` }} /><span className="grow cut">{name(r.name)}</span><b>{count(r.people)}</b></li>)}</ul>
        : <p className="empty">No visits counted yet in this period.</p>}
    </section>
  );
}
