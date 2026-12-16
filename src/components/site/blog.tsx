import type { Post } from '@/cms/types';
import { ICONS } from '@/cms/icons';
import { tone } from '@/cms/fields';
import { getAuthors, getPosts, getServices } from '@/lib/content';
import { ArrowBack, deep, Img, soft, Svg, Tick, Arrow } from './ui';

const LINES = Array.from({ length: 8 }, (_, i) => `M-10 ${60 + i * 9}C60 ${20 + i * 14} 90 ${170 - i * 12} 210 ${70 + i * 11}`).join('');

export function PostCards({ posts, as: H = 'h3' }: { posts: Post[]; as?: 'h2' | 'h3' }) {
  return (
    <ul className="al9">{posts.map((p) => (
      <li key={p.slug}><a href={`/blog/${p.slug}`}>
        {p.cover ? <span className="ar9 ph"><Img src={p.cover} w={340} h={260} sizes="210px" /></span> : <span className="ar9" style={deep(p.tone)} aria-hidden="true"><svg viewBox="0 0 200 200" preserveAspectRatio="none"><path d={LINES} fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" /></svg><span><Svg d={ICONS[p.icon] ?? ICONS.pen} size={28} width={1.8} /></span></span>}
        <span><span className="sm" style={{ fontWeight: 600, color: tone(p.tone).ink }}>{p.category}</span><H className="h4">{p.title}</H><span className="m sm">{p.excerpt}</span></span>
      </a></li>))}</ul>
  );
}

export const readingTime = (html: string) => Math.max(1, Math.round(html.replace(/<[^>]+>/g, ' ').split(/\s+/).length / 220));
const day = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : '');

export async function PostView({ post, header }: { post: Post; header: React.ReactNode }) {
  const [posts, authors, services] = await Promise.all([getPosts(), getAuthors(), getServices()]);
  const author = authors.find((a) => a.slug === post.author);
  const service = services.find((s) => s.path === post.service);
  const others = posts.filter((p) => p.slug !== post.slug);
  const next = [...others.filter((p) => p.category === post.category), ...others.filter((p) => p.category !== post.category)].slice(0, 2);
  const t = tone(post.tone);
  return (
    <>
      <section className="h9" style={{ '--a': t.bg, '--b': tone(Number(post.tone) + 1).bg } as React.CSSProperties}>{header}
        <div className="w"><div className="ah9"><a className="vs9" href="/blog"><ArrowBack size={20} />All posts</a><h1 className="h1">{post.title}</h1><p className="lead">{post.excerpt}</p>
          <p className="m sm" style={{ marginTop: 14 }}><span style={{ fontWeight: 600, color: t.ink }}>{post.category}</span>, {readingTime(post.html)} min read{author ? `, by ${author.name}` : ''}{post.publishedAt && <>, <time dateTime={new Date(post.publishedAt).toISOString()}>{day(post.publishedAt)}</time></>}</p></div></div></section>
      <main id="main">
        <article className="w"><div className="ab9">
          {post.cover && <p style={{ marginBottom: 28 }}><Img src={post.cover} alt={post.coverAlt} w={1440} h={810} sizes="(max-width:760px) 100vw, 720px" eager style={{ width: '100%', height: 'auto', borderRadius: 22 }} /></p>}
          {post.takeaways?.length > 0 && <div className="pnl9" style={soft(post.tone)}><p className="h4">In short</p><ul className="do7 sm9">{post.takeaways.map((x, i) => <li key={i}><Tick t={post.tone} size={22} /><span>{x}</span></li>)}</ul></div>}
          <div className="rt9" dangerouslySetInnerHTML={{ __html: post.html }} />
          {service && <p style={{ marginTop: 34 }}><a className="b b2" href={service.path}>See {service.name}<Arrow /></a></p>}
        </div></article>
        {next.length > 0 && <section className="sec"><div className="w"><div className="hd"><div><h2 className="h2">Keep reading</h2></div></div><PostCards posts={next} /></div></section>}
      </main>
    </>
  );
}
