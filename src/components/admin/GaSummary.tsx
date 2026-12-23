'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Report } from '@/lib/admin/ga';
import { PLACES } from '@/lib/admin/places';
import { call } from './api';
import { Help } from './Help';
import { count } from './marketing-format';
import { useLive } from './useLive';

type Data = { ready: boolean; report: Report[] | null };
const SHOWN = PLACES.filter((p) => p.property);

/** Today's users of the apps and visitors of the websites, from Google Analytics. Loaded after the dashboard, so a slow answer from Google never holds it up. */
export function GaSummary() {
  const [data, setData] = useState<Data | null>(null);
  const load = () => { call<Data>('GET', 'analytics?days=7').then(setData, () => {}); };
  useEffect(load, []);
  useLive(load);
  const report = data?.report;
  return (
    <section className="panel">
      <div className="panel-head"><h2>Users today, apps and websites <Help text="From Google Analytics: different people on each app and website today. Live means the last 30 minutes." /></h2><Link className="btn sm" href="/admin/apps-sites">See all</Link></div>
      {!data ? <p className="muted pad small">Loading…</p> : !report ? <p className="pad small">Google is not connected yet. <Link href="/admin/apps-sites">Connect it</Link></p> : (
        <dl className="kpis pad">
          {SHOWN.map((p) => { const r = report.find((x) => x.key === p.key)!; return <div className="kpi" key={p.key}><dt><i className="dot" style={{ background: p.colour }} /><Link href={`/admin/apps-sites/${p.key}`}>{p.name}</Link></dt><dd>{r.error ? '—' : count(r.today)}</dd><span className="muted small">{r.error ? 'Not readable yet' : `${count(r.live)} live · ${count(r.yesterday)} yesterday`}</span></div>; })}
        </dl>
      )}
    </section>
  );
}
