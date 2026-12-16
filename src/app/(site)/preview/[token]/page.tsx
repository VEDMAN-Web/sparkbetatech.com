import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPreview } from '@/lib/content';
import { PageView, PostPage } from '@/components/site/page-view';

// What an editor sees before saving. src/proxy.ts sends `/any-page?preview=token` here.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } };

export default async function Preview({ params }: { params: Promise<{ token: string }> }) {
  const found = await getPreview((await params).token);
  if (!found?.page && !found?.post) notFound();
  return found.post ? <PostPage post={found.post} /> : <PageView page={found.page!} />;
}
