import { plainHtml } from '@/lib/plain-html';

// Every public page. Made on the first visit, stored as ready HTML, and made again
// after something is saved in the admin (see lib/refresh.ts).
export const dynamic = 'force-static';
export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = () => [];

export async function GET(_: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  return plainHtml(`/render/${((await params).slug ?? []).join('/')}`.replace(/\/$/, ''));
}
