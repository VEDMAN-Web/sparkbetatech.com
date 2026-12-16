import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/seo';

export const dynamic = 'force-dynamic'; // SITE_URL is read when the server runs, not when it is built
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/preview/'] }, sitemap: `${SITE}/sitemap.xml` };
}
