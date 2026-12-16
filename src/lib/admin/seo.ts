import 'server-only';
import { adminDb } from './db';
import { liveStatus } from './docs';
import { loadNaming } from './settings';
import { isTop } from './page-kinds';
import { DESCRIPTION, TITLE, fullTitle, lengthNote } from './seo-rules';

export type SeoRow = {
  id: string; kind: 'pages' | 'posts'; name: string; path: string; status: string;
  title: string; description: string; h1: string; noindex: boolean; problems: string[];
};

const normal = (href: string) => {
  const site = process.env.SITE_URL || '';
  const path = site && href.startsWith(site) ? href.slice(site.length) || '/' : href;
  return path.split(/[?#]/)[0].replace(/(.)\/+$/, '$1');
};

/** Every address found anywhere inside a piece of content, also in links inside text. */
function linksIn(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === 'string') {
    if (value.startsWith('/') || value.startsWith('http')) out.add(normal(value));
    for (const m of value.matchAll(/href="([^"]+)"/g)) out.add(normal(m[1]));
  } else if (value && typeof value === 'object' && !(value instanceof Date)) {
    for (const v of Object.values(value)) linksIn(v, out);
  }
  return out;
}

// The main heading comes from a page top in the first place. Without one, the website shows the page name.
const h1Of = (page: any) => {
  const first = page.sections.find((s: any) => !s.hidden);
  return String((first && isTop(first.type) ? first.data.title : page.name) ?? '');
};

/** One row for each page and post, with everything that should be fixed. */
export async function seoOverview(): Promise<SeoRow[]> {
  const d = await adminDb();
  const [pages, posts, settings, services, media, naming] = await Promise.all([
    d.collection('pages').find().sort({ path: 1 }).toArray(),
    d.collection('posts').find().sort({ publishedAt: -1 }).toArray(),
    d.collection<{ _id: string; nav?: unknown; navButton?: unknown; footer?: unknown }>('settings').findOne({ _id: 'site' }),
    d.collection('services').find({ hidden: { $ne: true } }).toArray(),
    d.collection('media').find({ alt: '' }, { projection: { file: 1 } }).toArray(),
    loadNaming()
  ]);
  const docs = [
    ...pages.map((p) => ({ kind: 'pages' as const, doc: p, name: String(p.name), path: String(p.path), h1: h1Of(p), body: p.sections.filter((s: any) => !s.hidden) })),
    ...posts.map((p) => ({ kind: 'posts' as const, doc: p, name: String(p.title), path: `/blog/${p.slug}`, h1: String(p.title), body: [p.html, p.service, p.cover] }))
  ].map((x) => ({ ...x, status: liveStatus(x.doc) }));

  const live = docs.filter((x) => x.status === 'published');
  const linked = linksIn([settings?.nav, settings?.navButton, settings?.footer, services.map((s) => s.path)]);
  for (const x of live) for (const href of linksIn(x.body)) if (href !== x.path) linked.add(href);
  // The small path above each page heading links to the pages above it.
  for (const x of live) for (let up = x.path; up.lastIndexOf('/') > 0;) linked.add((up = up.slice(0, up.lastIndexOf('/'))));
  const blogListed = live.some((x) => x.kind === 'pages' && x.body.some((s: any) => s.type === 'blogList'));

  const count = (key: 'title' | 'description') => {
    const seen = new Map<string, number>();
    for (const x of live) {
      const v = String(x.doc.seo?.[key] ?? '').trim().toLowerCase();
      if (v) seen.set(v, (seen.get(v) ?? 0) + 1);
    }
    return seen;
  };
  const titles = count('title');
  const descriptions = count('description');

  return docs.map(({ kind, doc, name, path, status, h1, body }) => {
    const own = String(doc.seo?.title ?? '').trim();
    const title = fullTitle(own || name, naming);
    const description = String(doc.seo?.description ?? '').trim();
    const noindex = !!doc.seo?.noindex;
    const problems: string[] = [];
    if (status === 'published') {
      if (!noindex) {
        if (!own) problems.push('No Google title');
        else if (lengthNote(title.length, TITLE).state === 'bad') problems.push('Google title too long');
        if ((titles.get(own.toLowerCase()) ?? 0) > 1) problems.push('Same Google title as another page');
        if (!description) problems.push('No Google description');
        else if (lengthNote(description.length, DESCRIPTION).state === 'bad') problems.push('Google description too long');
        if ((descriptions.get(description.toLowerCase()) ?? 0) > 1) problems.push('Same description as another page');
        const found = path === '/' || linked.has(path) || (kind === 'posts' && blogListed);
        if (!found) problems.push('No other page links here');
      }
      if (!h1) problems.push('No main heading');
      const text = JSON.stringify(body);
      const noAlt = media.filter((m) => text.includes(m.file)).length + (kind === 'posts' ? imagesWithoutAlt(String(doc.html ?? '')) : 0) + (kind === 'posts' && doc.cover && !doc.coverAlt ? 1 : 0);
      if (noAlt) problems.push(`${noAlt} ${noAlt === 1 ? 'picture' : 'pictures'} without a description`);
    }
    return { id: String(doc._id), kind, name, path, status, title, description, h1, noindex, problems };
  });
}

const imagesWithoutAlt = (html: string) => (html.match(/<img\b[^>]*>/g) ?? []).filter((tag) => !/\balt="[^"]+"/.test(tag)).length;
