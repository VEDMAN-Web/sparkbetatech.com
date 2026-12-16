import 'server-only';
import type { Metadata } from 'next';
import { pageCard, postCard, shareAddress } from './share-image';
import type { Author, Page, Post, Service, Settings } from '@/cms/types';

export const SITE = (process.env.SITE_URL || 'https://sparkbetatech.com').replace(/\/$/, '');
export const url = (path: string) => (/^https?:/.test(path) ? path : SITE + (path === '/' ? '' : path) || SITE);

function base(s: Settings, o: { path: string; made: string; title: string; description: string; image?: string; noindex?: boolean; canonical?: string }): Metadata {
  const description = o.description || s.seo.defaultDescription;
  const image = url(o.image || o.made || s.seo.shareImage || '');
  const canonical = o.canonical ? url(o.canonical) : o.path === '/' ? `${SITE}/` : url(o.path);
  const own = Boolean(o.image); // a picture chosen in the admin can have any size and type
  // Apps show the site name on its own line, so the shared title is only about the page.
  const share = o.path === '/' ? o.title : o.title.replace(s.seo.titleSuffix, '').trim();
  const picture = { url: image, alt: share, ...(own ? {} : { width: 1200, height: 630, type: 'image/jpeg' }) };
  return {
    metadataBase: new URL(SITE), title: o.title, description,
    alternates: { canonical, types: { 'application/rss+xml': `${SITE}/rss.xml` } },
    robots: o.noindex ? { index: false, follow: true } : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
    openGraph: { type: 'website', siteName: s.brand.name, locale: 'en_IN', url: canonical, title: share, description, images: [picture] },
    twitter: { card: 'summary_large_image', title: share, description, images: [{ url: image, alt: share }] },
    verification: { google: s.seo.googleVerify || undefined, other: s.seo.bingVerify ? { 'msvalidate.01': s.seo.bingVerify } : undefined }
  };
}
const withName = (title: string, s: Settings) => (title.includes(s.brand.name) ? title : title + s.seo.titleSuffix);

export const pageMeta = (p: Page, s: Settings) => base(s, { path: p.path, made: shareAddress(p.path, pageCard(p)), title: withName(p.seo.title || p.name, s), description: p.seo.description, image: p.seo.image, noindex: p.seo.noindex, canonical: p.seo.canonical });
export function postMeta(p: Post, s: Settings, author?: Author): Metadata {
  const m = base(s, { path: `/blog/${p.slug}`, made: shareAddress(`/blog/${p.slug}`, postCard(p)), title: withName(p.seo.title || p.title, s), description: p.seo.description || p.excerpt, image: p.seo.image || p.cover, noindex: p.seo.noindex, canonical: p.seo.canonical });
  return { ...m, authors: author ? [{ name: author.name }] : undefined, openGraph: { ...m.openGraph, type: 'article', publishedTime: iso(p.publishedAt), modifiedTime: iso(p.updatedAt), section: p.category } };
}
const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : undefined);

/* ---------- structured data, only facts that are visible on the site ---------- */
const ORG = `${SITE}/#company`;
const ref = { '@id': ORG };

function company(s: Settings, services: Service[]) {
  const { contact: c, brand: b } = s;
  return {
    '@type': ['Organization', 'ProfessionalService'], '@id': ORG, name: b.name, legalName: b.legalName, url: `${SITE}/`, description: s.seo.defaultDescription,
    logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png`, width: 512, height: 512 }, image: `${SITE}/og/home`,
    telephone: c.phone, email: c.email, foundingDate: b.founded || undefined, areaServed: 'Worldwide',
    address: { '@type': 'PostalAddress', streetAddress: c.address.street, addressLocality: c.address.city, addressRegion: c.address.region, postalCode: c.address.postcode, addressCountry: 'IN' },
    geo: c.lat && c.lng ? { '@type': 'GeoCoordinates', latitude: c.lat, longitude: c.lng } : undefined, hasMap: c.mapUrl || undefined,
    contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: c.phone, email: c.email },
    sameAs: s.social.map((l) => l.href).filter(Boolean),
    knowsAbout: services.map((x) => x.name),
    makesOffer: services.map((x) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: x.name, url: url(x.path) } }))
  };
}

const crumbs = (list: [string, string][]) => ({ '@type': 'BreadcrumbList', itemListElement: list.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: path === '/' ? `${SITE}/` : url(path) })) });
const graph = (...nodes: object[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');

export function pageSchema(p: Page, s: Settings, services: Service[]) {
  const here = p.path === '/' ? `${SITE}/` : url(p.path);
  const type = p.path === '/contact' ? 'ContactPage' : p.path === '/about' ? 'AboutPage' : ['/blog', '/work', '/services'].includes(p.path) ? 'CollectionPage' : 'WebPage';
  const nodes: object[] = [company(s, services), { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: s.brand.name, publisher: ref, inLanguage: 'en' },
    { '@type': type, '@id': `${here}#page`, url: here, name: p.seo.title || p.name, description: p.seo.description, isPartOf: { '@id': `${SITE}/#website` }, about: ref, dateModified: iso(p.updatedAt), inLanguage: 'en' }];
  if (p.path !== '/') {
    const parents = p.path.split('/').slice(1, -1);
    nodes.push(crumbs([['Home', '/'], ...parents.map((x, i) => [x === 'services' ? 'Services' : x, `/${parents.slice(0, i + 1).join('/')}`] as [string, string]), [p.name, p.path]]));
  }
  if (p.kind === 'service') nodes.push({ '@type': 'Service', '@id': `${here}#service`, name: p.name, serviceType: p.name, description: p.seo.description, url: here, provider: ref, areaServed: 'Worldwide' });
  return graph(...nodes);
}

export function postSchema(p: Post, s: Settings, services: Service[], author?: Author) {
  const here = url(`/blog/${p.slug}`);
  return graph(company(s, services),
    { '@type': 'BlogPosting', '@id': `${here}#post`, mainEntityOfPage: here, url: here, headline: p.title, description: p.seo.description || p.excerpt, image: url(p.seo.image || p.cover || `/og/blog/${p.slug}`),
      datePublished: iso(p.publishedAt), dateModified: iso(p.updatedAt), articleSection: p.category, inLanguage: 'en', publisher: ref,
      author: author && !/team/i.test(author.name) ? { '@type': 'Person', name: author.name, jobTitle: author.role, worksFor: ref, sameAs: author.links } : ref },
    crumbs([['Home', '/'], ['Blog', '/blog'], [p.title, `/blog/${p.slug}`]]));
}
