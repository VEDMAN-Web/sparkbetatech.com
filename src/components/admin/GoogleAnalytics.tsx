'use client';
import Link from 'next/link';
import { useEffect, useState, type ChangeEvent } from 'react';
import type { GaKey, Item, SiteReport, Totals } from '@/lib/admin/ga';
import { call, CallError } from './api';
import { useFeedback } from './Feedback';
import { Help } from './Help';
import { Legend } from './BarChart';
import { LineChart } from './LineChart';
import { count } from './marketing-format';

type Site = { key: GaKey; name: string; host: string; colour: string };
type Data = { ready: boolean; email: string; sites: Site[]; report: SiteReport[] | null };
const PERIODS = [7, 28, 90];
const time = (s: number) => (s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`);
const change = (now: number, before: number) => (before ? `${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)}%` : '');

/** Google Analytics for the three websites: all together, or one at a time. */
export function GoogleAnalytics({ owner }: { owner: boolean }) {
  const { fail } = useFeedback();
  const [days, setDays] = useState(7);
  const [site, setSite] = useState<GaKey | 'all'>('all');
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const load = (d = days) => { setError(''); call<Data>('GET', `analytics?days=${d}`).then(setData, (e: CallError) => setError(e.message)); };
  useEffect(() => { load(days); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <section className="panel pad stack"><p>{error}</p><div><button type="button" className="btn" onClick={() => load()}>Try again</button></div></section>;
  if (!data) return <section className="panel pad"><p className="muted">Asking Google for the numbers…</p></section>;
  if (!data.ready || !data.report) return <Connect owner={owner} onDone={() => load()} fail={fail} />;

  const report = data.report, name = (k: GaKey) => data.sites.find((s) => s.key === k)!;
  const shown = site === 'all' ? report : report.filter((r) => r.key === site);
  const dates = report.find((r) => r.daily.length)?.daily.map((d) => d.date) ?? [];
  return (
    <>
      <div className="row wrap spread">
        <nav className="tabs" aria-label="Website">
          <button type="button" aria-selected={site === 'all'} onClick={() => setSite('all')}>All websites</button>
          {data.sites.map((s) => <button type="button" key={s.key} aria-selected={site === s.key} onClick={() => setSite(s.key)}><i className="dot" style={{ background: s.colour }} />{s.name}</button>)}
        </nav>
        <nav className="tabs" aria-label="Period">{PERIODS.map((d) => <button type="button" key={d} aria-selected={d === days} onClick={() => setDays(d)}>Last {d} days</button>)}</nav>
      </div>

      {report.filter((r) => r.error).map((r) => <p key={r.key} className="panel pad small" role="alert"><b>{name(r.key).name}:</b> {r.error}</p>)}

      <section className="panel">
        <div className="panel-head"><h2>Visitors today <Help text="Different people who opened the website, counted by Google Analytics in India time. Live means the last 30 minutes." /></h2></div>
        <div className="scroll-x"><table className="table">
          <thead><tr><th>Website</th><th className="num">Live now</th><th className="num">Today</th><th className="num">Yesterday</th><th className="num">Last {days} days</th><th className="num">Change</th></tr></thead>
          <tbody>{report.map((r) => <tr key={r.key}><td><span className="row" style={{ gap: 8 }}><i className="dot" style={{ background: name(r.key).colour }} /><b>{name(r.key).name}</b></span></td><td className="num">{count(r.live)}</td><td className="num">{count(r.today)}</td><td className="num">{count(r.yesterday)}</td><td className="num">{count(r.now.users)}</td><td className="num">{change(r.now.users, r.before.users) || '—'}</td></tr>)}
            {report.length > 1 && <tr><td><b>All three</b></td><td className="num"><b>{count(report.reduce((a, r) => a + (r.live ?? 0), 0))}</b></td><td className="num"><b>{count(report.reduce((a, r) => a + r.today, 0))}</b></td><td className="num"><b>{count(report.reduce((a, r) => a + r.yesterday, 0))}</b></td><td className="num"><b>{count(report.reduce((a, r) => a + r.now.users, 0))}</b></td><td /></tr>}
          </tbody>
        </table></div>
      </section>

      <Kpis totals={sum(shown.map((r) => r.now))} before={sum(shown.map((r) => r.before))} days={days} />

      <section className="panel">
        <div className="panel-head" style={{ flexWrap: 'wrap', rowGap: 8 }}><h2 style={{ flex: '1 0 auto' }}>Visitors per day</h2>{site === 'all' && <Legend sites={data.sites} />}</div>
        <div className="pad"><LineChart dates={dates} label="Visitors per day" empty="No visitors counted yet. Google starts counting from the day the tag went on the website."
          lines={shown.map((r) => ({ key: r.key, name: name(r.key).name, colour: name(r.key).colour, values: r.daily.map((d) => d.users) }))} /></div>
      </section>
      <section className="panel">
        <div className="panel-head" style={{ flexWrap: 'wrap', rowGap: 8 }}><h2 style={{ flex: '1 0 auto' }}>Pages opened per day <Help text="Every page someone opened, also when the same person opens several." /></h2>{site === 'all' && <Legend sites={data.sites} />}</div>
        <div className="pad"><LineChart dates={dates} label="Pages opened per day" empty="No pages opened yet in this period."
          lines={shown.map((r) => ({ key: r.key, name: name(r.key).name, colour: name(r.key).colour, values: r.daily.map((d) => d.views) }))} /></div>
      </section>

      <div className="cols">
        <List title="Pages they opened" help="Times each page was opened." rows={merge(shown, 'pages', site === 'all')} label={(p) => (p === '/' ? 'Homepage' : p)} />
        <List title="How they found you" help="Google's groups: Organic Search is Google search, Paid Social is your Meta ads, Direct is a typed link or WhatsApp." rows={merge(shown, 'channels')} />
        <List title="Where they came from" help="The website or app that sent them." rows={merge(shown, 'sources')} />
        <List title="Cities" rows={merge(shown, 'cities')} />
        <List title="Countries" rows={merge(shown, 'countries')} />
        <List title="Phone or computer" rows={merge(shown, 'devices')} label={(d) => d[0].toUpperCase() + d.slice(1)} />
      </div>
    </>
  );
}

function sum(list: Totals[]): Totals {
  return list.reduce((a, t) => ({ users: a.users + t.users, newUsers: a.newUsers + t.newUsers, sessions: a.sessions + t.sessions, views: a.views + t.views, seconds: a.seconds + t.seconds }), { users: 0, newUsers: 0, sessions: 0, views: 0, seconds: 0 });
}

/** The same list for several websites, added up. Pages keep the website's name in front. */
function merge(reports: SiteReport[], key: 'pages' | 'channels' | 'sources' | 'cities' | 'countries' | 'devices', prefix = false): Item[] {
  const total = new Map<string, number>();
  for (const r of reports) for (const it of r[key]) { const k = prefix ? `${r.key}|${it.name}` : it.name; total.set(k, (total.get(k) ?? 0) + it.value); }
  return [...total].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);
}

function Kpis({ totals: t, before: b, days }: { totals: Totals; before: Totals; days: number }) {
  const cells: [string, string, string, string?][] = [
    ['Visitors', count(t.users), change(t.users, b.users), 'Different people.'],
    ['New visitors', count(t.newUsers), change(t.newUsers, b.newUsers), 'People who came for the first time.'],
    ['Visits', count(t.sessions), change(t.sessions, b.sessions), 'One person can visit several times.'],
    ['Pages opened', count(t.views), change(t.views, b.views)],
    ['Time on site', t.users ? time(t.seconds / t.users) : '—', '', 'Average time each person spent with the page in front.']
  ];
  return (
    <section className="panel">
      <div className="panel-head"><h2>Last {days} days <Help text={`Change is against the ${days} days before.`} /></h2></div>
      <dl className="kpis five pad">{cells.map(([label, value, diff, help]) => <div className="kpi" key={label}><dt>{label}{help && <Help text={help} />}</dt><dd>{value}</dd>{diff && <span className={`small ${diff.startsWith('-') ? 'bad-text' : 'muted'}`}>{diff}</span>}</div>)}</dl>
    </section>
  );
}

const SITE_NAME: Record<string, string> = { sbt: 'SparkBeta Tech', videos: 'Videos', jewellery: 'Jewellery' };
function List({ title, help, rows, label = (x) => x }: { title: string; help?: string; rows: Item[]; label?: (x: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title} <Help text={help} /></h2></div>
      {rows.length ? <ul className="bars">{rows.map((r) => { const [k, rest] = r.name.includes('|') ? r.name.split('|') : ['', r.name]; return <li key={r.name}><i style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /><span className="grow cut">{k && <span className="muted">{SITE_NAME[k]} </span>}{label(rest)}</span><b>{count(r.value)}</b></li>; })}</ul>
        : <p className="empty">Nothing counted yet in this period.</p>}
    </section>
  );
}

/** Shown until the key of the service account is uploaded. */
function Connect({ owner, onDone, fail }: { owner: boolean; onDone: () => void; fail: (e: unknown) => void }) {
  const { say } = useFeedback();
  const [busy, setBusy] = useState(false);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { const r = await call<{ email: string }>('PUT', 'analytics', { file: await f.text() }); say(`Connected as ${r.email}.`); onDone(); } catch (err) { fail(err); }
    setBusy(false);
  };
  return (
    <section className="panel">
      <div className="panel-head"><h2>Connect Google Analytics</h2><span className="pill warn">Not connected</span></div>
      <div className="pad stack">
        <p>The three websites already send their visitors to Google Analytics. One last step lets this panel read the numbers.</p>
        {owner ? <>
          <ol className="stack" style={{ gap: 6, paddingLeft: 20, listStyle: 'decimal' }}>
            <li>Upload the key file (.json) of the service account below.</li>
            <li>In Google Analytics, add that service account as a <b>Viewer</b> on each of the three websites.</li>
          </ol>
          <label className="btn main" style={{ alignSelf: 'flex-start' }}>{busy ? 'Checking…' : 'Upload key file'}<input type="file" accept=".json,application/json" hidden disabled={busy} onChange={pick} /></label>
          <p className="muted small">The key is kept secret. Nobody can read it here again, also not you.</p>
        </> : <p className="muted">Ask the owner to connect it. <Link href="/admin/visitors">See visitors of sparkbetatech.com</Link> in the meantime.</p>}
      </div>
    </section>
  );
}
