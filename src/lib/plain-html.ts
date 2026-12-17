import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Public pages are drawn with React on the server and sent as plain HTML, without
// React in the browser. That keeps a page at about 10 KB of script instead of 160 KB.
// The drawing happens at the inside addresses /render..., this takes the result and removes
// the framework's scripts. src/proxy.ts does not let visitors open /render... themselves.

const SCRIPT = /<script\b[^>]*>[\s\S]*?<\/script>/g;
const FRAMEWORK = /^<script[^>]*(?:src="\/_next\/|id="_R_")|^<script[^>]*>(?:\(?self\.__next|\$R|requestAnimationFrame|self\.)/;
const PRELOAD = /<link rel="preload"[^>]*as="script"[^>]*>/g;
const SHEET = /<link rel="stylesheet" href="\/_next\/static\/([\w./-]+\.css)"[^>]*>/g;

// The styles travel inside the page, and the font and our script are asked for at its very top.
// So a first visitor gets the whole page in one go instead of seeing it arrive in pieces.
const sheets = new Map<string, Promise<string>>();
const sheet = (file: string) => {
  let css = sheets.get(file);
  if (!css) {
    css = readFile(path.join(process.cwd(), '.next/static', file), 'utf8').then((t) => t.replace(/url\((["']?)\.\.\//g, 'url($1/_next/static/'));
    css.catch(() => sheets.delete(file));
    sheets.set(file, css);
  }
  return css;
};
async function oneDelivery(html: string) {
  const files = [...html.matchAll(SHEET)].map((m) => m[1]);
  if (!files.length) return html;
  const css = (await Promise.all(files.map(sheet))).join('\n');
  const font = /url\(["']?([^)"']+\.p\.[^)"']*woff2)/.exec(css)?.[1], script = /<script src="(\/site\.js[^"]*)"/.exec(html)?.[1];
  const first = `${font ? `<link rel="preload" as="font" type="font/woff2" href="${font}" crossorigin>` : ''}${script ? `<link rel="preload" as="script" href="${script}">` : ''}<style>${css}</style>`;
  let done = false;
  return html.replace(SHEET, () => (done ? '' : ((done = true), first)));
}

export async function plainHtml(path: string, status = 200): Promise<Response> {
  const res = await fetch(`http://localhost:${process.env.PORT || 3400}${path}`, { cache: 'no-store', headers: { 'x-inside': '1' } });
  if (res.status === 404) return path === '/render-missing' ? new Response('Not found', { status: 404 }) : plainHtml('/render-missing', 404);
  if (!res.ok) throw new Error(`${path} could not be drawn (${res.status})`); // the stored copy stays in use
  const html = (await res.text()).replace(SCRIPT, (s) => (FRAMEWORK.test(s) ? '' : s)).replace(PRELOAD, '');
  return new Response(await oneDelivery(html).catch(() => html), { status, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
