import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getAuthors, getJobs, getPage, getPost, getServices, getSettings } from '@/lib/content';
import { jobMeta, jobSchema, pageMeta, pageSchema, postMeta, postSchema } from '@/lib/seo';
import { JobPage, PageView, PostPage } from '@/components/site/page-view';

// Draws a public page. Visitors get the stored copy made by src/app/[[...slug]]/route.ts.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug?: string[] }> };

async function load({ params }: Props) {
  const slug = (await params).slug ?? [];
  if (slug.length === 2 && slug[0] === 'blog') {
    const post = await getPost(slug[1]);
    return post ? { post } : null;
  }
  if (slug.length === 2 && slug[0] === 'careers') {
    const job = (await getJobs()).find((j) => j.slug === slug[1]);
    return job ? { job } : null;
  }
  const page = await getPage(`/${slug.join('/')}`);
  return page ? { page } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await load(props);
  if (!found) return {};
  const settings = await getSettings();
  if (found.job) return jobMeta(found.job, settings);
  return found.post ? postMeta(found.post, settings, (await getAuthors()).find((a) => a.slug === found.post.author)) : pageMeta(found.page!, settings);
}

export default async function SitePage(props: Props) {
  const found = await load(props);
  if (!found) notFound();
  const [settings, services, authors] = await Promise.all([getSettings(), getServices(), getAuthors()]);
  const schema = found.job ? jobSchema(found.job, settings, services) : found.post ? postSchema(found.post, settings, services, authors.find((a) => a.slug === found.post.author)) : pageSchema(found.page!, settings, services);
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />{found.job ? <JobPage job={found.job} /> : found.post ? <PostPage post={found.post} /> : <PageView page={found.page!} />}</>;
}
