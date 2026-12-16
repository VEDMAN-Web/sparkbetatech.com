import { NextResponse, type NextRequest } from 'next/server';
import { db } from '@/lib/db';

// Runs before every page. It keeps the website and the admin panel on their own
// addresses, sends old addresses to new ones, and catches addresses that do not exist.
export const config = { matcher: '/((?!_next/|img/|media/).*)' };

const FILES = new Set(['/favicon.ico', '/icon.svg', '/icon-512.png', '/apple-icon.png', '/robots.txt', '/sitemap.xml', '/rss.xml', '/site.js', '/threads.js']);
type Rule = { to: string; code: number };
type Known = { at: number; paths: Set<string>; rules: Map<string, Rule> };
let known: Known | null = null;
// src/lib/refresh.ts raises this number when something is saved, so the list below is read again at once.
const changes = globalThis as unknown as { __siteChanges?: number };
let seen = 0;
let loading: Promise<Known> | null = null;

async function load(): Promise<Known> {
  const d = await db();
  const live = { $or: [{ status: 'published' }, { status: 'scheduled' }], publishedAt: { $lte: new Date() } };
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const [pages, posts, rules, jobs] = await Promise.all([
    d.collection('pages').find({ status: 'published' }, { projection: { path: 1 } }).toArray(),
    d.collection('posts').find(live, { projection: { slug: 1 } }).toArray(),
    d.collection('redirects').find().toArray(),
    d.collection('jobs').find({}, { projection: { slug: 1, hidden: 1, closes: 1 } }).toArray()
  ]);
  const open = (j: Record<string, unknown>) => !j.hidden && (!j.closes || String(j.closes) >= today);
  return {
    at: Date.now(),
    paths: new Set([...pages.map((p) => p.path as string), ...posts.map((p) => `/blog/${p.slug}`), ...jobs.filter(open).map((j) => `/careers/${j.slug}`)]),
    // A closed vacancy sends people to the list of open ones.
    rules: new Map([...jobs.filter((j) => !open(j)).map((j) => [`/careers/${j.slug}`, { to: '/careers', code: 302 }] as [string, Rule]), ...rules.map((r) => [r.from as string, { to: r.to as string, code: r.code as number }] as [string, Rule])])
  };
}
const refresh = () => (loading ??= load().then((k) => (known = k)).finally(() => { loading = null; }));

/** The list is at most 30 seconds old. An address that is not on it is checked again, so a new page works at once. */
async function lookup(path: string): Promise<{ live: boolean; rule?: Rule }> {
  const latest = changes.__siteChanges ?? 0;
  if (!known || latest !== seen) { seen = latest; loading = null; await refresh(); }
  else if (Date.now() - known.at > 30_000) void refresh().catch(() => {});
  if (!known!.paths.has(path) && !known!.rules.has(path) && Date.now() - known!.at > 1500) await refresh();
  return { live: known!.paths.has(path), rule: known!.rules.get(path) };
}

const JUNK = /\.(php|aspx?|env|git|sql|zip|bak|cgi|jsp|yml|ini|log)\b|\/(wp-|\.|cgi-bin|vendor|phpmyadmin)/i;
async function note(path: string, req: NextRequest) {
  if (JUNK.test(path) || path.length > 200) return;
  await (await db()).collection<{ _id: string }>('notfound').updateOne({ _id: path }, { $inc: { hits: 1 }, $set: { last: new Date(), referrer: (req.headers.get('referer') ?? '').slice(0, 300) } }, { upsert: true });
}

const GONE = '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>This page is gone | SparkBeta Tech</title><body style="font:18px/1.5 Arial,sans-serif;max-width:520px;margin:15vh auto;padding:0 20px"><h1>This page is gone</h1><p>It belonged to our old website and has no new version.</p><p><a href="/">Go to the SparkBeta Tech homepage</a></p></body></html>';

export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  const host = (req.headers.get('host') ?? '').toLowerCase();
  const onAdmin = host === (process.env.ADMIN_HOST ?? 'admin.sparkbetatech.com');
  const adminPath = /^\/(admin|api\/admin)(\/|$)/.test(pathname);

  // The drawing addresses answer only to the server itself (see lib/plain-html.ts).
  if (pathname.startsWith('/render')) return req.headers.get('x-inside') && host.startsWith('localhost:') ? NextResponse.next() : to('/missing', req, true);
  if (adminPath) return onAdmin || process.env.NODE_ENV !== 'production' ? NextResponse.next() : to('/missing', req, true);
  if (pathname.startsWith('/api/') || pathname.startsWith('/og/') || FILES.has(pathname)) return NextResponse.next();
  const token = searchParams.get('preview');
  if (token && /^[\w-]{8,80}$/.test(token)) return to(`/preview/${token}`, req, true);
  if (onAdmin && pathname === '/') return NextResponse.redirect(new URL('/admin', base(req)));

  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '').toLowerCase() || '/' : '/';
  let found;
  try { found = await lookup(clean); } catch { return NextResponse.next(); } // database away: stored pages still open
  if (found.live) {
    if (clean === pathname) { const res = NextResponse.next(); if (onAdmin) res.headers.set('X-Robots-Tag', 'noindex'); return res; }
    return NextResponse.redirect(new URL(clean + req.nextUrl.search, base(req)), 301);
  }
  const rule = found.rule;
  if (rule) {
    void db().then((d) => d.collection('redirects').updateOne({ from: clean }, { $inc: { hits: 1 } })).catch(() => {});
    if (rule.code === 410) return new NextResponse(GONE, { status: 410, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    return NextResponse.redirect(new URL(rule.to, base(req)), rule.code);
  }
  void note(clean, req).catch(() => {});
  return to('/missing', req);
}

/** The address the visitor typed. Behind nginx the request itself says http and localhost. */
const base = (req: NextRequest) => `${req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '')}://${req.headers.get('host')}`;
function to(path: string, req: NextRequest, noindex = false) {
  const url = req.nextUrl.clone();
  url.pathname = path;
  url.search = '';
  const res = NextResponse.rewrite(url);
  if (noindex) res.headers.set('X-Robots-Tag', 'noindex');
  return res;
}
