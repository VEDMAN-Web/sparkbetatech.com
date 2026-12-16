import 'server-only';

// Public pages are drawn with React on the server and sent as plain HTML, without
// React in the browser. That keeps a page at about 10 KB of script instead of 160 KB.
// The drawing happens at the inside addresses /render..., this takes the result and removes
// the framework's scripts. src/proxy.ts does not let visitors open /render... themselves.

const SCRIPT = /<script\b[^>]*>[\s\S]*?<\/script>/g;
const FRAMEWORK = /^<script[^>]*(?:src="\/_next\/|id="_R_")|^<script[^>]*>(?:\(?self\.__next|\$R|requestAnimationFrame|self\.)/;
const PRELOAD = /<link rel="preload"[^>]*as="script"[^>]*>/g;

export async function plainHtml(path: string, status = 200): Promise<Response> {
  const res = await fetch(`http://localhost:${process.env.PORT || 3400}${path}`, { cache: 'no-store', headers: { 'x-inside': '1' } });
  if (res.status === 404) return path === '/render-missing' ? new Response('Not found', { status: 404 }) : plainHtml('/render-missing', 404);
  if (!res.ok) throw new Error(`${path} could not be drawn (${res.status})`); // the stored copy stays in use
  const html = (await res.text()).replace(SCRIPT, (s) => (FRAMEWORK.test(s) ? '' : s)).replace(PRELOAD, '');
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
