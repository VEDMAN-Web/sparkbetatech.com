import { renderAiSite } from '@/lib/ai-site';

export const dynamic = 'force-dynamic';

/** The page of ai.sparkbetatech.com. The web server asks for it here, and uses the copy in the site's own folder if this does not answer. */
export async function GET() {
  try {
    return new Response(await renderAiSite(), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Robots-Tag': 'noindex' } });
  } catch (err) {
    console.error(err);
    return new Response('Not available', { status: 503 });
  }
}
