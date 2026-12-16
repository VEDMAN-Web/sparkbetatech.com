import { plainHtml } from '@/lib/plain-html';

// What an editor sees before saving. src/proxy.ts sends `/any-page?preview=token` here.
export const dynamic = 'force-dynamic';
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const res = await plainHtml(`/render-preview/${(await params).token}`);
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
