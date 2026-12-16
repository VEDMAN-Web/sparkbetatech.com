import type { MetadataRoute } from 'next';
import { getLiveUrls } from '@/lib/content';
import { SITE, url } from '@/lib/seo';

export const dynamic = 'force-dynamic'; // small and rarely read, so always fresh
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await getLiveUrls()).map((u) => ({ url: u.path === '/' ? `${SITE}/` : url(u.path), lastModified: u.updatedAt }));
}
