import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { getPage, getPost } from '@/lib/content';
import { TONES } from '@/cms/fields';

// The picture people see when a page is shared. Made from the page title, stored after the first time.
export const revalidate = false;
export const dynamicParams = true;
export const generateStaticParams = () => [];
const font = () => readFile(path.join(process.cwd(), 'src/fonts/schibsted-600.ttf'));
const logo = () => readFile(path.join(process.cwd(), 'public/img/logo.svg'));

export async function GET(_: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  const slug = (await params).slug ?? [];
  let title = '', label = 'AI, software and video', t = 0;
  if (slug[0] === 'blog' && slug.length === 2) {
    const post = await getPost(slug[1]);
    if (post) { title = post.title; label = post.category; t = Number(post.tone); }
  } else {
    const page = await getPage(slug[0] === 'home' ? '/' : `/${slug.join('/')}`);
    const top = page?.sections[0]?.data;
    if (page) { title = top?.title || page.name; label = page.path === '/' ? label : page.name; t = Number(top?.tone) || 0; }
  }
  if (!title) return new Response('Not found', { status: 404 });
  const [type, mark] = await Promise.all([font(), logo()]);
  const a = TONES[t % 6], b = TONES[(t + 1) % 6];
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 76, background: `linear-gradient(140deg, ${a.soft}, ${a.deep} 55%, ${b.deep})`, fontFamily: 'S', color: '#14132B' }}>
      <img src={`data:image/svg+xml;base64,${mark.toString('base64')}`} width={330} height={90} />
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 30, color: a.ink, marginBottom: 18 }}>{label}</div>
        <div style={{ fontSize: title.length > 48 ? 62 : 74, lineHeight: 1.08, letterSpacing: -2 }}>{title}</div>
      </div>
      <div style={{ fontSize: 28, color: '#3A3B5E' }}>sparkbetatech.com</div>
    </div>,
    { width: 1200, height: 630, fonts: [{ name: 'S', data: type, weight: 600 }] }
  );
}
