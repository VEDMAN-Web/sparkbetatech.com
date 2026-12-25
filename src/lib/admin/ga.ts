import 'server-only';
import { createSign } from 'node:crypto';
import { ApiError } from './errors';
import { adminDb } from './db';
import { open, seal } from '../mail';
import { PLACES, type Place } from './places';
import { playStats, type PlayStats } from './play';

// Users of the apps and visitors of the websites, read from Google Analytics (Firebase uses it too).
// Google needs a "service account" key for that: the owner uploads its file once in the admin. It is
// kept scrambled, like the email key, and never shown again. The service account only has to be a
// Viewer on each property, and may only view reports in the Play Console.

type KeyDoc = { _id: 'ga'; key?: string; email?: string; savedAt?: Date };
const table = async () => (await adminDb()).collection<KeyDoc>('private');
export async function gaStatus() {
  const d = await (await table()).findOne({ _id: 'ga' });
  return { ready: Boolean(d?.key), email: d?.email ?? '' };
}

/** Checks the file Google gave and keeps it. */
export async function saveGaKey(text: string) {
  let k: { type?: string; client_email?: string; private_key?: string; token_uri?: string };
  try { k = JSON.parse(text); } catch { throw new ApiError(400, 'This is not the key file. Pick the .json file that Google downloaded.'); }
  if (k.type !== 'service_account' || !k.client_email?.endsWith('.iam.gserviceaccount.com') || !k.private_key?.includes('PRIVATE KEY')) throw new ApiError(400, 'This file is not a service account key. Pick the .json file that Google downloaded.');
  const keep = JSON.stringify({ client_email: k.client_email, private_key: k.private_key });
  await (await table()).updateOne({ _id: 'ga' }, { $set: { key: seal(keep), email: k.client_email, savedAt: new Date() } }, { upsert: true });
  token = null;
  cache.clear();
  asked.clear();
  return k.client_email;
}

let token: { value: string; until: number } | null = null, asking: Promise<string> | null = null;
/** A pass for Google that lasts an hour. Everyone who needs it at the same moment waits for the same one. */
async function accessToken() {
  if (token && token.until > Date.now() + 60_000) return token.value;
  asking ??= newToken().finally(() => { asking = null; });
  return asking;
}

async function newToken() {
  const d = await (await table()).findOne({ _id: 'ga' });
  if (!d?.key) throw new ApiError(503, 'Google Analytics is not connected yet.', { missing: true });
  const k = JSON.parse(open(d.key)) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000), b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/devstorage.read_only', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const jwt = `${body}.${createSign('RSA-SHA256').update(body).sign(k.private_key, 'base64url')}`;
  const res = await fetch(process.env.GA_TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}` }).catch(() => null);
  if (!res || res.status >= 500 || res.status === 429) throw new ApiError(502, 'Google is not answering right now. Try again in a few minutes.');
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new ApiError(502, 'Google did not accept the key. Upload a new key file.');
  token = { value: j.access_token, until: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return token.value;
}

type Req = { dimensions?: { name: string }[]; metrics: { name: string }[]; dateRanges?: Range[]; orderBys?: object[]; limit?: number };
type GaRow = { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] };
async function google(path: string, body: object) {
  const res = await fetch(`${process.env.GA_API || 'https://analyticsdata.googleapis.com'}/v1beta/${path}`, { method: 'POST', signal: AbortSignal.timeout(20_000), headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (res.status === 403) throw new Error('No access yet: add the service account as a Viewer on this property.');
  if (!res.ok) throw new Error(j.error?.message?.slice(0, 200) || `Google answered ${res.status}.`);
  return j;
}
const rows = (r: { rows?: GaRow[] }) => (r.rows ?? []).map((x) => ({ d: (x.dimensionValues ?? []).map((v) => v.value), m: (x.metricValues ?? []).map((v) => Number(v.value) || 0) }));

export type Totals = { users: number; newUsers: number; sessions: number; views: number; seconds: number };
export type Item = { name: string; value: number };
export type Report = {
  key: string; live: number | null; today: number; yesterday: number; now: Totals; before: Totals;
  daily: { date: string; users: number; views: number; sessions: number; newUsers: number }[];
  pages: Item[]; channels: Item[]; sources: Item[]; cities: Item[]; countries: Item[]; devices: Item[]; error?: string;
  // Only for apps
  week?: number; month?: number; crashFree?: number | null; play?: PlayStats | null; playError?: string;
};

const EMPTY: Totals = { users: 0, newUsers: 0, sessions: 0, views: 0, seconds: 0 };
const blank = (key: string): Report => ({ key, live: null, today: 0, yesterday: 0, now: EMPTY, before: EMPTY, daily: [], pages: [], channels: [], sources: [], cities: [], countries: [], devices: [] });
const metrics = (...names: string[]) => names.map((name) => ({ name }));
type Range = { startDate: string; endDate: string };
const last = (days: number): Range => ({ startDate: `${days - 1}daysAgo`, endDate: 'today' });
const top = (dim: string, metric: string, range: Range, limit: number): Req => ({ dimensions: [{ name: dim }], metrics: [{ name: metric }], dateRanges: [range], orderBys: [{ metric: { metricName: metric }, desc: true }], limit });

async function usage(place: Place, days: number): Promise<Report> {
  const range = last(days), app = place.kind === 'app', p = `properties/${place.property}`;
  const ranges = [range, { startDate: `${2 * days - 1}daysAgo`, endDate: `${days}daysAgo` }, { startDate: 'today', endDate: 'today' }, { startDate: 'yesterday', endDate: 'yesterday' }];
  const batch = (requests: Req[]) => google(`${p}:batchRunReports`, { requests });
  // For a website: how every visit came in. For an app: what brought each new user the first time.
  const came = (dim: string, limit: number) => (app ? top(`firstUser${dim}`, 'newUsers', range, limit) : top(`session${dim}`, 'activeUsers', range, limit));
  const [a, b, crash] = await Promise.all([
    batch([
      { dimensions: [{ name: 'date' }], metrics: metrics('activeUsers', 'screenPageViews', 'sessions', 'newUsers'), dateRanges: [range], limit: 400 },
      { metrics: metrics('activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'userEngagementDuration'), dateRanges: ranges },
      top(app ? 'unifiedScreenName' : 'pagePath', 'screenPageViews', range, 10), came('DefaultChannelGroup', 8), top('city', 'activeUsers', range, 10)
    ]),
    batch([top(app ? 'appVersion' : 'deviceCategory', 'activeUsers', range, app ? 8 : 5), top('country', 'activeUsers', range, 10), came('Source', 10), { metrics: metrics('activeUsers'), dateRanges: [last(7), last(30)] }]),
    app ? google(`${p}:runReport`, { metrics: metrics('crashFreeUsersRate', 'activeUsers'), dateRanges: [range] }).catch(() => null) : null
  ]);
  const [daily, totals, pages, channels, cities] = (a.reports as object[]).map(rows), [devices, countries, sources, actives] = (b.reports as object[]).map(rows);
  // With several periods Google adds the period as the last column: date_range_0, _1 …
  const period = (list: ReturnType<typeof rows>, i: number) => list.find((x) => x.d.at(-1) === `date_range_${i}`)?.m;
  const of = (i: number): Totals => { const r = period(totals, i); return r ? { users: r[0], newUsers: r[1], sessions: r[2], views: r[3], seconds: r[4] } : EMPTY; };
  const found = new Map(daily.map((x) => [`${x.d[0].slice(0, 4)}-${x.d[0].slice(4, 6)}-${x.d[0].slice(6)}`, x.m]));
  // Days as this property counts them: an app can be set to another time zone than India.
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: a.reports[0].metadata?.timeZone || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
  const item = (r: ReturnType<typeof rows>) => r.map((x) => ({ name: x.d[0], value: x.m[0] })).filter((x) => x.name && x.name !== '(not set)');
  const free = crash ? rows(crash)[0]?.m : null;
  return {
    key: place.key, live: null, now: of(0), before: of(1), today: of(2).users, yesterday: of(3).users,
    daily: Array.from({ length: days }, (_, i) => day.format(Date.now() - (days - 1 - i) * 86400_000)).map((date) => { const m = found.get(date) ?? [0, 0, 0, 0]; return { date, users: m[0], views: m[1], sessions: m[2], newUsers: m[3] }; }),
    pages: item(pages), channels: item(channels), cities: item(cities), devices: item(devices), countries: item(countries), sources: item(sources),
    ...(app && { week: period(actives, 0)?.[0] ?? 0, month: period(actives, 1)?.[0] ?? 0, crashFree: free?.[1] ? free[0] : null })
  };
}

/** One answer for everyone who asks within a few seconds, however many screens are open. */
const asked = new Map<string, { at: number; answer: Promise<unknown> }>();
function shared<T>(key: string, ms: number, ask: () => Promise<T>): Promise<T | null> {
  const hit = asked.get(key);
  if (hit && hit.at > Date.now() - ms) return hit.answer as Promise<T | null>;
  const answer = ask().catch(() => null);
  asked.set(key, { at: Date.now(), answer });
  return answer;
}

/** People there right now. null when it is not known: no number is better than a wrong one. */
async function liveUsers({ key, property, live }: Place) {
  if (live) {
    const numbers = await shared(`port ${live.port}`, 4_000, async () => {
      const res = await fetch(`http://127.0.0.1:${live.port}/live`, { cache: 'no-store', signal: AbortSignal.timeout(3_000) });
      if (!res.ok) throw new Error(`Port ${live.port} answered ${res.status}.`);
      return await res.json() as Record<string, number>;
    });
    return numbers?.[live.count] ?? null;
  }
  return shared(key, 25_000, () => google(`properties/${property}:runRealtimeReport`, { metrics: metrics('activeUsers'), minuteRanges: [{ startMinutesAgo: 4, endMinutesAgo: 0 }] }).then((r) => rows(r)[0]?.m[0] ?? 0));
}

// The other numbers change slowly at Google, so one answer is kept for two minutes. People who
// ask at the same moment share one question. When Google fails, the last good answer stays for an hour.
const cache = new Map<string, { at: number; data: Report }>(), running = new Map<string, Promise<Report>>();
async function placeReport(place: Place, days: number): Promise<Report> {
  const id = `${place.key} ${days}`, hit = cache.get(id);
  if (hit && hit.at > Date.now() - 2 * 60_000) return hit.data;
  const job = running.get(id) ?? readPlace(place, days).then((report) => {
    if (report.error) return hit && hit.at > Date.now() - 3600_000 ? hit.data : report;
    cache.set(id, { at: Date.now(), data: report });
    return report;
  }).finally(() => running.delete(id));
  running.set(id, job);
  return job;
}

async function readPlace(place: Place, days: number): Promise<Report> {
  const [data, play] = await Promise.all([
    place.property ? usage(place, days).catch((e: Error): Report => ({ ...blank(place.key), error: e.message })) : blank(place.key),
    place.console ? accessToken().then((t) => playStats(place.console!, place.address, days, t)).then((play) => ({ play }), (e: Error) => ({ playError: e.message })) : {}
  ]);
  return { ...data, ...play };
}

/** The numbers of everything, or of one app or website. */
export async function gaReport(days: number, key?: string) {
  await accessToken();
  return Promise.all(PLACES.filter((p) => !key || p.key === key).map(async (p) => {
    const [report, live] = await Promise.all([placeReport(p, days), p.property ? liveUsers(p) : null]);
    return { ...report, live };
  }));
}
