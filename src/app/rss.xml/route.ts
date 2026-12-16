import { getPosts, getSettings } from '@/lib/content';
import { SITE } from '@/lib/seo';

export const dynamic = 'force-dynamic';
const x = (s: string) => s.replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function GET() {
  const [posts, s] = await Promise.all([getPosts(), getSettings()]);
  const items = posts.map((p) => `<item><title>${x(p.title)}</title><link>${SITE}/blog/${p.slug}</link><guid>${SITE}/blog/${p.slug}</guid><description>${x(p.excerpt)}</description><pubDate>${new Date(p.publishedAt!).toUTCString()}</pubDate></item>`).join('');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${x(s.brand.name)} blog</title><link>${SITE}/blog</link><description>${x(s.seo.defaultDescription)}</description>${items}</channel></rss>`, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
