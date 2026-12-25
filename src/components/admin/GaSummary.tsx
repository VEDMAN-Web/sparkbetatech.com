'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Report } from '@/lib/admin/ga';
import { PLACES } from '@/lib/admin/places';
import { call } from './api';
import { Help } from './Help';
import { Loading } from './Loading';
import { count } from './marketing-format';
import { useLive } from './useLive';

type Data = { ready: boolean; report: Report[] | null };
const SHOWN = PLACES.filter((p) => p.property);

/** Today's users of the apps and visitors of the websites, from Google Analytics. Loaded after the dashboard, so a slow answer from Google never holds it up. */
export function GaSummary() {
  const [data, setData] = useState<Data | null>(null);
  const load = () => { call<Data>('GET', 'analytics?days=7').then(setData, () => {}); };
  useEffect(load, []);
  useLive(load, 10_000);
  const report = data?.report;
  return (
    <section className="panel">
      <div className="panel-head"><h2>Users today, apps and websites <Help text="From Google Analytics: different people on each app and website today. Live is now: people with Crush Call open at this moment, and for the others the last 5 minutes." /></h2><Link prefetch={false} className="btn sm" href="/admin/apps-sites">See all</Link></div>
      {!data ? <Loading text="Loading…" /> : !report ? <p className="pad small">Google is not connected yet. <Link prefetch={false} href="/admin/apps-sites">Connect it</Link></p> : (
        <dl className="numbers five">
          {SHOWN.map((p) => { const r = report.find((x) => x.key === p.key)!; return <div className="kpi" key={p.key}><dt><i className="dot" style={{ background: p.colour }} /><Link prefetch={false} className="name-link" href={`/admin/apps-sites/${p.key}`}>{p.name}</Link></dt><dd>{r.error ? '—' : count(r.today)}</dd><dd className="muted small">{r.error ? 'Not readable yet' : `${count(r.live)} live · ${count(r.yesterday)} yesterday`}</dd></div>; })}
        </dl>
      )}
    </section>
  );
}
