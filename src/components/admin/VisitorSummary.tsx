import Link from 'next/link';
import { visitNumbers } from '@/lib/admin/visits';
import { Help } from './Help';
import { count } from './marketing-format';

/** How many people are on the website, in one line. Used on the dashboard and on the Visitors screen. */
export async function VisitorSummary({ link = true }: { link?: boolean }) {
  const v = await visitNumbers();
  const cells: [string, number][] = [['On the website now', v.live], ['Today', v.today.people], ['Yesterday', v.yesterday.people], ['Last 7 days', v.week.people], ['Last 30 days', v.month.people]];
  return (
    <section className="panel">
      <div className="panel-head"><h2>People who visited the website <Help text="Different people, not page views. Someone who comes back with the same phone or computer is counted once. Robots are left out." /></h2>{link && <Link prefetch={false} className="btn sm" href="/admin/visitors">See details</Link>}</div>
      <dl className="numbers five">{cells.map(([label, n]) => <div className="kpi" key={label}><dt>{label}</dt><dd>{count(n)}</dd></div>)}</dl>
    </section>
  );
}
