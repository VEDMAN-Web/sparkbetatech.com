'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type ReactNode } from 'react';
import type { Item, Report, Totals } from '@/lib/admin/ga';
import { PLACES, placeOf, type Place } from '@/lib/admin/places';
import { call, CallError } from './api';
import { useFeedback } from './Feedback';
import { Help } from './Help';
import { Legend } from './BarChart';
import { LineChart } from './LineChart';
import { Loading } from './Loading';
import { count } from './marketing-format';
import { useLive } from './useLive';

type Data = { ready: boolean; email: string; report: Report[] | null };
const PERIODS = [7, 28, 90];
const APPS = PLACES.filter((p) => p.kind === 'app'), SITES = PLACES.filter((p) => p.kind === 'site');
const time = (s: number) => (s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`);
const change = (now: number, before: number) => { if (!before) return ''; const p = Math.round(((now - before) / before) * 100); return `${p > 0 ? '+' : ''}${p}%`; };
const tone = (diff = '') => (diff.startsWith('+') ? 'good-text' : diff.startsWith('-') ? 'bad-text' : 'muted');
const dayName = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Asks the server for the numbers and shows the right screen while waiting, not connected or failed. */
function Numbers({ owner, place, children }: { owner: boolean; place?: string; children: (report: Report[], days: number, periods: ReactNode) => ReactNode }) {
  const { fail } = useFeedback();
  const [days, setDays] = useState(7);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [at, setAt] = useState('');
  const asked = useRef(0), waiting = useRef(false);
  // quiet: an update by itself. When it fails the numbers on screen simply stay until the next one.
  const load = (d = days, quiet = false) => {
    if (quiet && waiting.current) return;
    waiting.current = true;
    const mine = ++asked.current; // only the newest question may answer
    if (!quiet) setError('');
    call<Data>('GET', `analytics?days=${d}${place ? `&place=${place}` : ''}`).then(
      (r) => { if (mine !== asked.current) return; setData(r); setError(''); setAt(new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })); },
      (e: CallError) => { if (mine === asked.current && !quiet) setError(e.message); }).finally(() => { if (mine === asked.current) waiting.current = false; });
  };
  useEffect(() => { load(days); }, [days]); // eslint-disable-line react-hooks/exhaustive-deps
  useLive(() => { if (data?.ready) load(days, true); }, 10_000);

  if (error) return <section className="panel pad stack"><p>{error}</p><div><button type="button" className="btn" onClick={() => load()}>Try again</button></div></section>;
  if (!data) return <Loading text="Asking Google for the numbers…" tall />;
  if (!data.ready || !data.report) return <Connect owner={owner} onDone={() => load()} fail={fail} />;
  return children(data.report, days, <div className="row wrap"><span className="muted small row" style={{ gap: 6 }}><i className="dot live" />Updated {at} <Help text="This page updates by itself, no need to refresh. Live now is asked every 10 seconds. The other numbers come from Google every 2 minutes, and Google itself can need a few hours to finish counting a day." /></span><div className="tabs" role="tablist" aria-label="Period">{PERIODS.map((d) => <button type="button" role="tab" key={d} aria-selected={d === days} onClick={() => setDays(d)}>Last {d} days</button>)}</div></div>);
}

const Name = ({ p }: { p: Place }) => <Link href={`/admin/apps-sites/${p.key}`} className="name-link row"><i className="dot" style={{ background: p.colour }} />{p.name}</Link>;

/** All apps and websites on one screen. */
export function Overview({ owner }: { owner: boolean }) {
  return (
    <Numbers owner={owner}>{(report, days, periods) => {
      const of = (p: Place) => report.find((r) => r.key === p.key)!;
      const can = (p: Place) => Boolean(p.property) && !of(p).error; // its numbers can be read
      const sites = SITES.filter(can), apps = APPS.filter(can);
      const total = (pick: (r: Report) => number) => count(sites.reduce((a, p) => a + pick(of(p)), 0));
      const lines = (list: Place[]) => list.map((p) => ({ key: p.key, name: p.name, colour: p.colour, values: of(p).daily.map((d) => d.users) }));
      return (
        <>
          <div className="row wrap spread"><span className="muted small">{APPS.length} apps and {SITES.length} websites</span>{periods}</div>
          <section className="panel">
            <div className="panel-head"><h2>Apps <Help text="Live now is counted by the app’s own server. Crush Call: signed-in people with the app open at this moment. Shillong Teer: phones that used the app in the last 5 minutes. The other users come from Google Analytics (Firebase), up to an hour behind. Installs and rating come from Google Play, two or three days behind." /></h2></div>
            <div className="scroll-x"><table className="table even">
              <thead><tr><th>App</th><th className="num">Live now</th><th className="num">Today</th><th className="num">Yesterday</th><th className="num">Monthly active</th><th className="num">New in {days} days</th><th className="num">Installs in {days} days</th><th className="num">Rating</th></tr></thead>
              <tbody>{APPS.map((p) => { const r = of(p), ok = can(p); return <tr key={p.key}><td><Name p={p} /></td><td className="num">{count(r.live)}</td><td className="num">{ok ? count(r.today) : '—'}</td><td className="num">{ok ? count(r.yesterday) : '—'}</td><td className="num">{ok ? count(r.month) : '—'}</td><td className="num">{ok ? count(r.now.newUsers) : '—'}</td><td className="num">{count(r.play?.installs)}</td><td className="num">{r.play?.rating ? r.play.rating.toFixed(1) : '—'}</td></tr>; })}</tbody>
            </table></div>
          </section>
          <section className="panel">
            <div className="panel-head"><h2>Websites <Help text="Different people who opened the website, counted by Google Analytics. Live now means the last 5 minutes." /></h2></div>
            <div className="scroll-x"><table className="table even">
              <thead><tr><th>Website</th><th className="num">Live now</th><th className="num">Today</th><th className="num">Yesterday</th><th className="num">Last {days} days</th><th className="num">Change</th></tr></thead>
              <tbody>{SITES.map((p) => { const r = of(p), ok = can(p); return <tr key={p.key}><td><Name p={p} /></td>{ok ? <><td className="num">{count(r.live)}</td><td className="num">{count(r.today)}</td><td className="num">{count(r.yesterday)}</td><td className="num">{count(r.now.users)}</td><td className={`num ${tone(change(r.now.users, r.before.users))}`}>{change(r.now.users, r.before.users) || '—'}</td></> : <td className="num" colSpan={5}><span className="pill warn">Not connected yet</span></td>}</tr>; })}
                <tr><td><b>All websites</b></td><td className="num"><b>{total((r) => r.live ?? 0)}</b></td><td className="num"><b>{total((r) => r.today)}</b></td><td className="num"><b>{total((r) => r.yesterday)}</b></td><td className="num"><b>{total((r) => r.now.users)}</b></td><td /></tr>
              </tbody>
            </table></div>
          </section>
          <div className="cols even"><Chart title="App users per day" lines={lines(apps)} report={apps.map(of)} empty="No app users counted yet in this period." />
          <Chart title="Website visitors per day" lines={lines(sites)} report={sites.map(of)} empty="No visitors counted yet in this period." /></div>
        </>
      );
    }}</Numbers>
  );
}

/** One app or one website. */
export function PlacePage({ place, owner }: { place: string; owner: boolean }) {
  const p = placeOf(place)!, app = p.kind === 'app';
  return (
    <Numbers owner={owner} place={place}>{([r], days, periods) => {
      const line = (pick: (d: Report['daily'][number]) => number) => [{ key: p.key, name: p.name, colour: p.colour, values: r.daily.map(pick) }];
      return (
        <>
          <div className="row wrap spread"><span className="muted small">{p.address}</span>{periods}</div>
          {!p.property && <p className="panel pad" role="status"><span className="pill warn">Not connected yet</span> {p.todo}</p>}
          {r.error && <p className="panel empty" role="alert">{r.error}</p>}
          {p.property && !r.error && <Now cells={app ? [
            ['Live now', r.live, p.live?.port === 5100 ? 'Signed in, with the app open at this moment.' : 'Phones that used the app in the last 5 minutes.'], ['Daily active users', r.today, 'Different people who opened the app today.'], ['Yesterday', r.yesterday], ['Weekly active users', r.week ?? 0, 'Different people in the last 7 days.'], ['Monthly active users', r.month ?? 0, 'Different people in the last 30 days.']
          ] : [['Live now', r.live, 'In the last 5 minutes.'], ['Visitors today', r.today, 'Different people today.'], ['Yesterday', r.yesterday]]} />}
          {p.property && !r.error && <Period r={r} days={days} app={app} />}
          {p.property && !r.error && <div className="cols even">
            <Chart title={app ? 'Active users per day' : 'Visitors per day'} lines={line((d) => d.users)} report={[r]} empty="Nothing counted yet in this period." />
            <Chart title={app ? 'New users per day' : 'Pages opened per day'} lines={line((d) => (app ? d.newUsers : d.views))} report={[r]} empty="Nothing counted yet in this period." />
          </div>}
          {app && <Play r={r} p={p} days={days} />}
          {p.property && !r.error && <div className="cols even three">
            <List title={app ? 'How new users found the app' : 'How they found you'} help={app ? 'Google’s groups. Paid means your ads, Organic Search is Google or Play search, Direct means Google could not see where they came from.' : 'Google’s groups: Organic Search is Google search, Paid Social is your Meta ads, Direct is a typed link or WhatsApp.'} rows={r.channels} />
            <List title="Where they came from" help={app ? 'The website, ad network or store that brought each new user.' : 'The website or app that sent them.'} rows={r.sources} />
            <List title="Countries" rows={r.countries} />
            <List title="Cities" rows={r.cities} />
            <List title={app ? 'Screens they opened' : 'Pages they opened'} help={app ? 'Times each screen was opened.' : 'Times each page was opened.'} rows={r.pages} label={(x) => (x === '/' ? 'Homepage' : x)} />
            {app ? <List title="App versions" help="Which version people have on their phone. Old versions mean they have not updated yet." rows={r.devices} /> : <List title="Phone or computer" rows={r.devices} label={(d) => d[0].toUpperCase() + d.slice(1)} />}
          </div>}
        </>
      );
    }}</Numbers>
  );
}

type Line = { key: string; name: string; colour: string; values: number[] };
function Chart({ title, lines, report, empty }: { title: string; lines: Line[]; report: Report[]; empty: string }) {
  // Two properties can be a day apart when they use other time zones, so the longest list of days leads.
  const dates = report.map((r) => r.daily.map((d) => d.date)).sort((a, b) => b.length - a.length)[0] ?? [];
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title}</h2></div>
      <div className="pad"><LineChart dates={dates} label={title} empty={empty} lines={lines} />{lines.length > 1 && <Legend sites={lines} />}</div>
    </section>
  );
}

function Cells({ cells }: { cells: [string, ReactNode, string?, string?][] }) {
  return <dl className="numbers" style={{ '--n': cells.length } as CSSProperties}>{cells.map(([label, value, help, diff]) => <div className="kpi" key={label}><dt>{label}{help && <Help text={help} />}</dt><dd>{value}</dd>{cells.some((c) => c[3]) && <dd className={`small ${tone(diff)}`}>{diff || '\u00a0'}</dd>}</div>)}</dl>;
}

function Now({ cells }: { cells: [string, number | null, string?][] }) {
  return <section className="panel"><div className="panel-head"><h2>Right now</h2></div><Cells cells={cells.map(([l, v, h]) => [l, count(v), h])} /></section>;
}

function Period({ r, days, app }: { r: Report; days: number; app: boolean }) {
  const t: Totals = r.now, b = r.before;
  const cells: [string, ReactNode, string?, string?][] = [
    [app ? 'Active users' : 'Visitors', count(t.users), 'Different people.', change(t.users, b.users)],
    [app ? 'New users' : 'New visitors', count(t.newUsers), app ? 'People who opened the app for the first time.' : 'People who came for the first time.', change(t.newUsers, b.newUsers)],
    [app ? 'Times opened' : 'Visits', count(t.sessions), app ? 'One person can open the app several times.' : 'One person can visit several times.', change(t.sessions, b.sessions)],
    [app ? 'Screens opened' : 'Pages opened', count(t.views), undefined, change(t.views, b.views)],
    [app ? 'Time in the app' : 'Time on site', t.users ? time(t.seconds / t.users) : '—', 'Average for each person in this period.']
  ];
  if (app) cells.push(['Without a crash', r.crashFree == null ? '—' : `${(r.crashFree * 100).toFixed(1)}%`, 'The share of people for whom the app never crashed in this period. Above 99% is good.']);
  return <section className="panel"><div className="panel-head"><h2>Last {days} days <Help text={`Change is against the ${days} days before.`} /></h2></div><Cells cells={cells} /></section>;
}

function Play({ r, p, days }: { r: Report; p: Place; days: number }) {
  const s = r.play;
  return (
    <section className="panel">
      <div className="panel-head"><h2>Google Play <Help text="Google writes these reports once a day, and they are usually two or three days behind. That is why they can differ from the users above." /></h2>{s && <span className="muted small">Up to {dayName(s.upTo)}</span>}</div>
      {!s ? <p className="empty">{r.playError ?? 'Google Play has no install report for this app yet.'}</p> : <>
        <Cells cells={[
          [`Installs in ${days} days`, count(s.installs), 'People who installed the app.'], ['Uninstalls', count(s.uninstalls), 'People who removed it in the same days.'],
          ['Phones with the app', count(s.devices), 'Phones that have the app now and were switched on in the last 30 days.'], ['Rating', s.rating ? `${s.rating.toFixed(2)} of 5` : '—', 'Average of all star ratings on Google Play.']
        ]} />
        <div className="pad"><LineChart dates={s.daily.map((d) => d.date)} label="Installs per day" empty="No installs in this period." lines={[{ key: `${p.key}-installs`, name: 'Installs', colour: p.colour, values: s.daily.map((d) => d.installs) }]} /></div>
      </>}
    </section>
  );
}

function List({ title, help, rows, label = (x) => x }: { title: string; help?: string; rows: Item[]; label?: (x: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title} <Help text={help} /></h2></div>
      {rows.length ? <ul className="bars">{rows.map((r) => <li key={r.name}><i style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /><span className="grow cut">{label(r.name)}</span><b>{count(r.value)}</b></li>)}</ul>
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
      <div className="panel-head"><h2>Connect Google</h2><span className="pill warn">Not connected</span></div>
      <div className="pad stack">
        <p>The apps and websites already send their numbers to Google. One last step lets this panel read the numbers.</p>
        {owner ? <>
          <ol className="stack" style={{ gap: 6, paddingLeft: 20, listStyle: 'decimal' }}>
            <li>Upload the key file (.json) of the service account below.</li>
            <li>In Google Analytics, add that service account as a <b>Viewer</b> on each app and website.</li>
          </ol>
          <label className="btn main" style={{ alignSelf: 'flex-start' }}>{busy ? 'Checking…' : 'Upload key file'}<input type="file" accept=".json,application/json" hidden disabled={busy} onChange={pick} /></label>
          <p className="muted small">The key is kept secret. Nobody can read it here again, also not you.</p>
        </> : <p className="muted">Ask the owner to connect it. <Link href="/admin/visitors">See visitors of sparkbetatech.com</Link> in the meantime.</p>}
      </div>
    </section>
  );
}
