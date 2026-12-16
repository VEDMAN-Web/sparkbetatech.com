'use client';
import Link from 'next/link';
import { Help } from './Help';
import { count, rupees } from './marketing-format';
import { headline, useMarketing } from './useMarketing';

/** Today's ad numbers in one line, for the dashboard. */
export function MarketingSummary() {
  const { data, error, missing } = useMarketing('last_7d');
  const today = data && headline(data);
  const week = data?.period && Object.values(data.period).reduce((n, site) => n + site.leads, 0);
  return (
    <section className="panel">
      <div className="panel-head"><h2>Ads <Help text="Both websites together, from Meta Ads. Open Marketing to see each website and campaign." /></h2><Link className="btn sm" href="/admin/marketing">Open marketing</Link></div>
      <div className="pad">
        {!data ? <p className="muted">{missing ? 'Ad numbers are not connected yet.' : error ? `Could not load the numbers. ${error}` : 'Loading the numbers…'}</p> : (
          <dl className="kpis">
            <div className="kpi"><dt>Spent today</dt><dd>{rupees(today?.spend)}</dd></div>
            <div className="kpi"><dt>Ad clicks today</dt><dd>{count(today?.clicks)}</dd></div>
            <div className="kpi"><dt>Leads today</dt><dd>{count(today?.leads)}</dd></div>
            <div className="kpi"><dt>Leads, last 7 days</dt><dd>{count(week)}</dd></div>
          </dl>
        )}
      </div>
    </section>
  );
}
