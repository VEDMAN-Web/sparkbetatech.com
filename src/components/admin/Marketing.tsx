'use client';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { formatTime } from '@/lib/admin/format';
import type { Marketing as Data, SiteKey } from '@/lib/admin/meta';
import { BarChart, Legend } from './BarChart';
import { Help } from './Help';
import { Icon } from './Icon';
import { count, rupees, SITE_COLOUR } from './marketing-format';
import { Top } from './Shell';
import { headline, useMarketing } from './useMarketing';

const RANGES = [['last_7d', 'Last 7 days'], ['last_14d', 'Last 14 days'], ['last_28d', 'Last 28 days'], ['this_month', 'This month'], ['last_month', 'Last month'], ['maximum', 'All time']];
const METRICS = { link_clicks: 'Ad clicks', leads: 'Leads', spend: 'Spent (₹)', impressions: 'Ad views' };
const LEAD_LABEL: Record<SiteKey, string> = { video: 'Leads (WhatsApp + forms)', jewellery: 'Leads (WhatsApp chats)' };
const STATUS: Record<string, string> = { ACTIVE: 'On', PAUSED: 'Off', CAMPAIGN_PAUSED: 'Off', ADSET_PAUSED: 'Off', ARCHIVED: 'Archived', DELETED: 'Deleted' };

/** Adds up rows of the same day and website. */
function perDay<T extends { site: SiteKey }>(rows: T[], date: (r: T) => string, value: (r: T) => number) {
  const sums = new Map<string, { date: string; site: SiteKey; value: number }>();
  for (const r of rows) {
    const key = `${date(r)}|${r.site}`;
    sums.set(key, { date: date(r), site: r.site, value: (sums.get(key)?.value ?? 0) + value(r) });
  }
  return [...sums.values()];
}

export function Marketing() {
  const [range, setRange] = useState('last_7d');
  const { data, error, missing, busy, load } = useMarketing(range);
  const today = data && headline(data);
  return (
    <>
      <Top title="Marketing" help="Ads and leads of the video site and the jewellery site.">
        {data && <span className="muted small only-wide">Updated {formatTime(data.updated_at)}</span>}
        {!missing && <button type="button" className="btn" disabled={busy} onClick={() => load()}><Icon name="refresh" size={18} />{busy ? 'Loading…' : 'Refresh'}</button>}
      </Top>
      <main className="body">
        {missing && <div className="panel empty stack" style={{ gap: 6 }}><h2>Ad numbers are not connected yet</h2><p>{error}</p><p>The missing key is named META_ACCESS_TOKEN. Ask your developer to add it. Nothing else is needed.</p></div>}
        {!missing && !data && <p className={error ? 'note bad' : 'panel empty'} role="status">{error ? `Could not load the numbers. ${error}` : 'Loading the numbers…'}</p>}
        {data && (
          <>
            {error && <p className="note bad" role="status">Could not load newer numbers. {error}</p>}
            {data.errors.length > 0 && <p className="note warn">Some numbers did not load: {data.errors.join(' · ')}</p>}
            <p>{today ? `Today so far: ${rupees(today.spend)} spent on ads, ${count(today.clicks)} ad clicks and ${count(today.leads)} leads across both sites.` : 'Today’s ad numbers could not be loaded.'}</p>
            <Numbers data={data} range={range} setRange={setRange} />
          </>
        )}
      </main>
    </>
  );
}

function Numbers({ data, range, setRange }: { data: Data; range: string; setRange: (r: string) => void }) {
  const [metric, setMetric] = useState<keyof typeof METRICS>('link_clicks');
  const { sites, today, period, web, campaigns } = data;
  const money = metric === 'spend';
  return (
    <>
      <Heading title="Today" help="Today's numbers from Meta Ads, in India time. They update every few minutes, and Meta can be 15 to 30 minutes behind." />
      <div className="cols">
        {sites.map((s) => {
          const t = today?.[s.key];
          return <SiteCard key={s.key} site={s.key} title={s.name} items={[['Spent', rupees(t?.spend)], ['Ad views', count(t?.impressions)], ['Ad clicks', count(t?.link_clicks), "Clicks on the ad's link today."], [LEAD_LABEL[s.key], count(t?.leads)]]} />;
        })}
      </div>

      <Heading title="Ads over time" help="Pick a period to see what each site's ads did. Full days only: today is in the cards above.">
        <select className="input" style={{ width: 'auto' }} aria-label="Period" value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="input" style={{ width: 'auto' }} aria-label="Chart shows" value={metric} onChange={(e) => setMetric(e.target.value as keyof typeof METRICS)}>{Object.entries(METRICS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </Heading>
      <div className="cols">
        {sites.map((s) => {
          const p = period?.[s.key];
          return <SiteCard key={s.key} site={s.key} title={`${s.name}, chosen period`} items={[['Spent', rupees(p?.spend)], ['Ad clicks', count(p?.link_clicks)], ['Leads', count(p?.leads)], ['Cost per lead', rupees(p?.cost_per_lead), 'Money spent divided by leads. Lower is better.']]} />;
        })}
      </div>
      <section className="panel pad stack">
        <div className="row wrap spread"><h3>{METRICS[metric]} per day</h3><Legend sites={sites} /></div>
        <BarChart sites={sites} points={perDay(data.daily, (r) => r.date, (r) => r[metric])} label={`${METRICS[metric]} per day for each site`} money={money} format={money ? rupees : count} empty="No ad spend in this period yet." />
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Each campaign <Help text="Every campaign with SBV (video site) or Jewellery in its name. Per lead = money spent divided by leads." /></h2></div>
        <div className="scroll-x">
          <table className="table">
            <thead><tr><th>Campaign</th><th>Status</th><th className="right">Spent</th><th className="right">Views</th><th className="right">Clicks</th><th className="right">Leads</th><th className="right">Per lead</th></tr></thead>
            <tbody>
              {campaigns.map((c, i) => (
                <tr key={i}>
                  <td><span className="row"><i className="dot" style={{ background: SITE_COLOUR[c.site] }} />{c.campaign}</span></td>
                  <td>{STATUS[c.status] || c.status || '—'}</td>
                  <td className="right">{rupees(c.spend)}</td><td className="right">{count(c.impressions)}</td><td className="right">{count(c.link_clicks)}</td><td className="right">{count(c.leads)}</td><td className="right">{rupees(c.cost_per_lead)}</td>
                </tr>
              ))}
              {!campaigns.length && <tr><td colSpan={7} className="muted">No ad spend in this period yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <Heading title="Websites, last 7 days" help="Counted by the Meta pixel on each site. Page visits count every page load, so one person opening the site twice counts twice. Days follow US Pacific time." />
      <div className="cols">
        {sites.map((s) => {
          const w = web[s.key];
          return <SiteCard key={s.key} site={s.key} title={s.host} items={[['Page visits', count(w.visits)], ['WhatsApp taps', count(w.whatsapp_taps), 'Taps on a WhatsApp or contact button on the site.'], ['Form fills', count(w.form_fills), 'Forms sent from the site.']]} />;
        })}
      </div>
      <section className="panel pad stack">
        <div className="row wrap spread"><h3>Page visits per day</h3><Legend sites={sites} /></div>
        <BarChart sites={sites} points={perDay(data.visits_daily, (r) => r.day, (r) => r.count)} label="Page visits per day for each site" format={count} empty="No visits counted yet." />
      </section>
      <details className="panel pad">
        <summary><b>What these numbers mean</b></summary>
        <ul className="stack" style={{ gap: 8, marginTop: 12 }}>
          <li><b>Ad views:</b> how many times the ad was shown.</li>
          <li><b>Ad clicks:</b> clicks on the ad’s link.</li>
          <li><b>Leads:</b> for the video site, taps on a WhatsApp button and form fills on the site. For the jewellery ad, WhatsApp chats started straight from the ad.</li>
          <li><b>Per lead:</b> money spent divided by leads.</li>
        </ul>
      </details>
    </>
  );
}

const Heading = ({ title, help, children }: { title: string; help: string; children?: ReactNode }) => (
  <div className="row wrap spread" style={{ minHeight: 40, marginTop: 4 }}><h2 className="row">{title} <Help text={help} /></h2>{children && <div className="row">{children}</div>}</div>
);

function SiteCard({ site, title, items }: { site: SiteKey; title: string; items: [label: string, value: string, help?: string][] }) {
  return (
    <section className="panel">
      <div className="panel-head"><h3 className="row"><i className="dot" style={{ background: SITE_COLOUR[site] }} />{title}</h3></div>
      <dl className="numbers" style={{ '--n': items.length } as CSSProperties}>{items.map(([label, value, help]) => <div key={label} className="kpi"><dt>{label} <Help text={help} /></dt><dd>{value}</dd></div>)}</dl>
    </section>
  );
}
