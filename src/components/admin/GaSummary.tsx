'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { SiteReport } from '@/lib/admin/ga';
import { call } from './api';
import { Help } from './Help';
import { count } from './marketing-format';

type Data = { ready: boolean; sites: { key: string; name: string; colour: string }[]; report: SiteReport[] | null };

/** Today's visitors of all the websites, from Google Analytics. Loaded after the dashboard, so a slow answer from Google never holds it up. */
export function GaSummary() {
  const [data, setData] = useState<Data | null>(null);
  useEffect(() => { call<Data>('GET', 'analytics?days=7').then(setData, () => setData(null)); }, []);
  const report = data?.report;
  return (
    <section className="panel">
      <div className="panel-head"><h2>Visitors today, all websites <Help text="From Google Analytics: different people on each website today, India time. Live means the last 30 minutes." /></h2><Link className="btn sm" href="/admin/analytics">See charts</Link></div>
      {!data ? <p className="muted pad small">Loading…</p> : !report ? <p className="pad small">Google Analytics is not connected yet. <Link href="/admin/analytics">Connect it</Link></p> : (
        <dl className="kpis five pad">
          {report.map((r) => { const s = data.sites.find((x) => x.key === r.key)!; return <div className="kpi" key={r.key}><dt><i className="dot" style={{ background: s.colour }} />{s.name}</dt><dd>{r.error ? '—' : count(r.today)}</dd><span className="muted small">{r.error ? 'Not readable yet' : `${count(r.live)} live · ${count(r.yesterday)} yesterday`}</span></div>; })}
          <div className="kpi"><dt>All websites</dt><dd>{count(report.reduce((a, r) => a + r.today, 0))}</dd><span className="muted small">{count(report.reduce((a, r) => a + r.now.users, 0))} in the last 7 days</span></div>
        </dl>
      )}
    </section>
  );
}
