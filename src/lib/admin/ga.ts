import 'server-only';
import { createSign } from 'node:crypto';
import { ApiError } from './errors';
import { adminDb } from './db';
import { open, seal } from '../mail';

// Visitors of the websites, read from Google Analytics. Google needs a "service account"
// key for that: the owner uploads its file once in the admin. It is kept scrambled, like the
// email key, and never shown again. The service account only has to be a Viewer on each property.

export const GA_SITES = [
  { key: 'sbt', name: 'SparkBeta Tech', host: 'sparkbetatech.com', property: '570935833', colour: '#2F86F6' },
  { key: 'videos', name: 'SparkBeta Videos', host: 'videos.sparkbetatech.com', property: '570952981', colour: '#4F45DB' },
  { key: 'jewellery', name: 'Jewellery', host: 'jewellery.sparkbetatech.com', property: '570932929', colour: '#D4761C' },
  { key: 'ai', name: 'SparkBeta AI', host: 'ai.sparkbetatech.com', property: '571323939', colour: '#16A34A' }
] as const;
export type GaKey = (typeof GA_SITES)[number]['key'];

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
  return k.client_email;
}

let token: { value: string; until: number } | null = null;
async function accessToken() {
  if (token && token.until > Date.now() + 60_000) return token.value;
  const d = await (await table()).findOne({ _id: 'ga' });
  if (!d?.key) throw new ApiError(503, 'Google Analytics is not connected yet.', { missing: true });
  const k = JSON.parse(open(d.key)) as { client_email: string; private_key: string };
  const now = Math.floor(Date.now() / 1000), b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/analytics.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 })}`;
  const jwt = `${body}.${createSign('RSA-SHA256').update(body).sign(k.private_key, 'base64url')}`;
  const res = await fetch(process.env.GA_TOKEN_URL || 'https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(15_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${jwt}` });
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
export type SiteReport = {
  key: GaKey; live: number | null; today: number; yesterday: number; now: Totals; before: Totals;
  daily: { date: string; users: number; views: number; sessions: number }[];
  pages: Item[]; channels: Item[]; sources: Item[]; cities: Item[]; countries: Item[]; devices: Item[]; error?: string;
};

const dayOf = (back: number) => new Date(Date.now() + 330 * 60_000 - back * 86400_000).toISOString().slice(0, 10);
const EMPTY: Totals = { users: 0, newUsers: 0, sessions: 0, views: 0, seconds: 0 };
const TOTALS = ['activeUsers', 'newUsers', 'sessions', 'screenPageViews', 'userEngagementDuration'].map((name) => ({ name }));
type Range = { startDate: string; endDate: string };
const top = (dim: string, metric: string, range: Range, limit: number): Req => ({ dimensions: [{ name: dim }], metrics: [{ name: metric }], dateRanges: [range], orderBys: [{ metric: { metricName: metric }, desc: true }], limit });

async function siteReport(site: (typeof GA_SITES)[number], days: number): Promise<SiteReport> {
  const range = { startDate: `${days - 1}daysAgo`, endDate: 'today' };
  const ranges = [range, { startDate: `${2 * days - 1}daysAgo`, endDate: `${days}daysAgo` }, { startDate: 'today', endDate: 'today' }, { startDate: 'yesterday', endDate: 'yesterday' }];
  const p = `properties/${site.property}`;
  const [a, b, live] = await Promise.all([
    google(`${p}:batchRunReports`, { requests: [
      { dimensions: [{ name: 'date' }], metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }, { name: 'sessions' }], dateRanges: [range], limit: 400 },
      { metrics: TOTALS, dateRanges: ranges },
      top('pagePath', 'screenPageViews', range, 10), top('sessionDefaultChannelGroup', 'activeUsers', range, 8), top('city', 'activeUsers', range, 10)
    ] }),
    google(`${p}:batchRunReports`, { requests: [top('deviceCategory', 'activeUsers', range, 5), top('country', 'activeUsers', range, 10), top('sessionSource', 'activeUsers', range, 10)] }),
    google(`${p}:runRealtimeReport`, { metrics: [{ name: 'activeUsers' }] }).catch(() => null)
  ]);
  const [daily, totals, pages, channels, cities] = (a.reports as object[]).map(rows), [devices, countries, sources] = (b.reports as object[]).map(rows);
  // With several periods Google adds the period as the last column: date_range_0, _1 …
  const of = (i: number): Totals => { const r = totals.find((x) => x.d.at(-1) === `date_range_${i}`)?.m; return r ? { users: r[0], newUsers: r[1], sessions: r[2], views: r[3], seconds: r[4] } : EMPTY; };
  const found = new Map(daily.map((x) => [`${x.d[0].slice(0, 4)}-${x.d[0].slice(4, 6)}-${x.d[0].slice(6)}`, x.m]));
  const item = (r: ReturnType<typeof rows>) => r.map((x) => ({ name: x.d[0], value: x.m[0] }));
  return {
    key: site.key, live: live ? (rows(live)[0]?.m[0] ?? 0) : null, now: of(0), before: of(1), today: of(2).users, yesterday: of(3).users,
    daily: Array.from({ length: days }, (_, i) => dayOf(days - 1 - i)).map((date) => { const m = found.get(date) ?? [0, 0, 0]; return { date, users: m[0], views: m[1], sessions: m[2] }; }),
    pages: item(pages), channels: item(channels), cities: item(cities).filter((x) => x.name !== '(not set)'), devices: item(devices), countries: item(countries), sources: item(sources)
  };
}

// Google's numbers change slowly, so one answer is kept for five minutes.
const cache = new Map<number, { at: number; data: SiteReport[] }>();
export async function gaReport(days: number) {
  const hit = cache.get(days);
  if (hit && hit.at > Date.now() - 5 * 60_000) return hit.data;
  await accessToken();
  const data = await Promise.all(GA_SITES.map((s) => siteReport(s, days).catch((e: Error): SiteReport => ({ key: s.key, live: null, today: 0, yesterday: 0, now: EMPTY, before: EMPTY, daily: [], pages: [], channels: [], sources: [], cities: [], countries: [], devices: [], error: e.message }))));
  if (data.some((d) => !d.error)) cache.set(days, { at: Date.now(), data });
  return data;
}
