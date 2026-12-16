import { getPage, getPost } from '@/lib/content';
import { drawShareImage, pageCard, postCard } from '@/lib/share-image';

// Share pictures, made from the page title and stored after the first time.
export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = () => [];

export async function GET(_: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  const slug = (await params).slug ?? [];
  if (slug[0] === 'blog' && slug.length === 2) {
    const post = await getPost(slug[1]);
    return post ? drawShareImage(postCard(post)) : new Response('Not found', { status: 404 });
  }
  const page = await getPage(slug[0] === 'home' ? '/' : `/${slug.join('/')}`);
  return page ? drawShareImage(pageCard(page)) : new Response('Not found', { status: 404 });
}
