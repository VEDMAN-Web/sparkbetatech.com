import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAuthors, getPage, getPost, getServices, getSettings } from '@/lib/content';
import { pageMeta, pageSchema, postMeta, postSchema } from '@/lib/seo';
import { PageView, PostPage } from '@/components/site/page-view';

// Every public page. Built once on the first visit, kept as ready HTML, and
// built again after something is saved in the admin (see lib/refresh.ts).
export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug?: string[] }> };

async function load({ params }: Props) {
  const slug = (await params).slug ?? [];
  if (slug.length === 2 && slug[0] === 'blog') {
    const post = await getPost(slug[1]);
    return post ? { post } : null;
  }
  const page = await getPage(`/${slug.join('/')}`);
  return page ? { page } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  if (!found) return {};
  const settings = await getSettings();
  return found.post ? postMeta(found.post, settings, (await getAuthors()).find((a) => a.slug === found.post.author)) : pageMeta(found.page!, settings);
}

export default async function SitePage(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const [settings, services, authors] = await Promise.all([getSettings(), getServices(), getAuthors()]);
  const schema = found.post ? postSchema(found.post, settings, services, authors.find((a) => a.slug === found.post.author)) : pageSchema(found.page!, settings, services);
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />{found.post ? <PostPage post={found.post} /> : <PageView page={found.page!} />}</>;
}
