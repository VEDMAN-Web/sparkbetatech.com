import 'server-only';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import type { Job, Page, Post } from '@/cms/types';
import { tone } from '@/cms/fields';
import { ICONS } from '@/cms/icons';

// The picture people see when a page is shared on WhatsApp, LinkedIn, Slack and so on:
// the page's own artwork (public/og-art, made by scripts/og-art.py) with its title on it.
const DESIGN = 4; // raise after a design change, so apps fetch the new pictures

type Card = { title: string; label: string; tone: number; art: string; icon?: string; photo?: string };
const BY_PATH: Record<string, string> = { '/': 'home', '/services': 'services', '/work': 'work' };
const SCENES = new Set(['agent', 'auto', 'app', 'web', 'res', 'vid', 'people']);

export function pageCard(p: Page): Card {
  const top = p.sections?.[0]?.data ?? {};
  const t = Number(top.tone) || 0;
  const art = BY_PATH[p.path] ?? (SCENES.has(top.scene) ? top.scene : p.path === '/blog' ? 'post-0' : 'home');
  const title = p.path === '/blog' ? 'Plain advice on AI, software and video' : top.title || p.name;
  return { title, label: p.path === '/' ? 'AI agents, automation, apps and websites' : p.name, tone: t, art, icon: art === 'post-0' ? 'pen' : undefined };
}
export const postCard = (p: Post): Card => ({ title: p.title, label: p.category, tone: Number(p.tone) || 0, art: `post-${(Number(p.tone) || 0) % 6}`, icon: p.cover ? undefined : p.icon, photo: p.cover || undefined });
export const jobCard = (j: Job): Card => ({ title: j.title, label: 'We are hiring', tone: Number(j.tone) || 0, art: 'people' });

/** Address of the picture. It changes when the words on it change, so apps do not keep an old one. */
export const shareAddress = (pagePath: string, c: Card) => `/og${pagePath === '/' ? '/home' : pagePath}?v=${createHash('sha1').update(JSON.stringify([DESIGN, c])).digest('hex').slice(0, 8)}`;

const file = {
  font: () => readFile(path.join(process.cwd(), 'src/fonts/schibsted-600.ttf')),
  logo: () => readFile(path.join(process.cwd(), 'public/img/logo.svg')),
  art: (name: string) => readFile(path.join(process.cwd(), 'public/og-art', `${name}.jpg`))
};
/** The photo of a blog post, cut to the size of the panel on the right. Without it the plain card is used. */
async function photo(src: string) {
  const name = path.basename(src);
  const full = src.startsWith('/media/') ? path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || './uploads', name) : src.startsWith('/img/') ? path.join(process.cwd(), 'public', path.normalize(src)) : '';
  return full ? sharp(await readFile(full)).resize(430, 400, { fit: 'cover', position: 'attention' }).jpeg({ quality: 90 }).toBuffer().catch(() => null) : null;
}
const data = (type: string, b: Buffer | string) => `data:image/${type};base64,${Buffer.from(b).toString('base64')}`;

export async function drawShareImage(c: Card): Promise<Response> {
  const [font, logo, art, shot] = await Promise.all([file.font(), file.logo(), file.art(c.art), c.photo ? photo(c.photo).catch(() => null) : null]);
  const ink = tone(c.tone).ink, size = c.title.length > 56 ? 52 : c.title.length > 34 ? 58 : 66;
  const png = await new ImageResponse(
    <div style={{ width: 1200, height: 630, display: 'flex', position: 'relative', fontFamily: 'S', color: '#14132B' }}>
      <img src={data('jpeg', art)} width={1200} height={630} style={{ position: 'absolute', left: 0, top: 0 }} />
      {shot && <img src={data('jpeg', shot)} width={430} height={400} style={{ position: 'absolute', left: 690, top: 115, borderRadius: 40 }} />}
      {c.icon && <div style={{ position: 'absolute', left: 840, top: 250, width: 130, height: 130, borderRadius: 36, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <img width={66} height={66} src={data('svg+xml', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${ink}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[c.icon] ?? ICONS.pen}</svg>`)} /></div>}
      <div style={{ position: 'absolute', left: 64, top: 0, width: 540, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '62px 0 58px' }}>
        <img src={data('svg+xml', logo)} width={300} height={82} />
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 26, color: ink, marginBottom: 16 }}>{c.label}</div>
          <div style={{ fontSize: size, lineHeight: 1.08, letterSpacing: -1.6 }}>{c.title}</div>
        </div>
        <div style={{ fontSize: 26, color: '#3A3B5E' }}>sparkbetatech.com</div>
      </div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'S', data: font, weight: 600 }] }
  ).arrayBuffer();
  // WhatsApp skips heavy pictures, so this is a light JPEG (about 70 KB)
  const jpeg = await sharp(Buffer.from(png)).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, s-maxage=2592000' } });
}
