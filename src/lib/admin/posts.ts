import 'server-only';
import { ICONS } from '@/cms/icons';
import { str } from './api';
import { cleanHref, cleanImage, cleanSeo } from './clean';
import { cleanHtml } from './clean-html';
import { ApiError } from './errors';
import { slugify } from './slug';

export function cleanPost(input: any) {
  const title = str(input?.title, 240);
  if (!title) throw new ApiError(400, 'Give the post a title.');
  const slug = slugify(str(input.slug, 120) || title);
  if (!slug) throw new ApiError(400, 'Write a web address for this post using letters and numbers.');
  const date = input.publishedAt ? new Date(input.publishedAt) : null;
  if (date && Number.isNaN(date.getTime())) throw new ApiError(400, 'The publish date is not correct.');
  return {
    slug, title,
    excerpt: str(input.excerpt, 800),
    category: str(input.category, 60),
    tone: [0, 1, 2, 3, 4, 5].includes(input.tone) ? input.tone : 0,
    icon: typeof input.icon === 'string' && Object.hasOwn(ICONS, input.icon) ? input.icon : 'pen',
    cover: cleanImage(input.cover, 'Cover picture'),
    coverAlt: str(input.coverAlt, 320),
    takeaways: (Array.isArray(input.takeaways) ? input.takeaways : []).slice(0, 12).map((t: unknown) => str(t, 600)).filter(Boolean),
    html: cleanHtml(String(input.html ?? '').slice(0, 500_000)),
    author: str(input.author, 100),
    service: cleanHref(input.service, 'Service this post supports'),
    publishedAt: date,
    seo: cleanSeo(input.seo)
  };
}
