import Form from 'next/form';
import Link from 'next/link';
import { Icon } from '@/components/admin/Icon';
import { NewDocButton } from '@/components/admin/NewDoc';
import { Top } from '@/components/admin/Shell';
import { StatusPill } from '@/components/admin/StatusPill';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, contains } from '@/lib/admin/db';
import { liveStatus } from '@/lib/admin/docs';
import { formatTime } from '@/lib/admin/format';

export const metadata = { title: 'Blog' };

const FILTERS = [['', 'All'], ['published', 'On the website'], ['scheduled', 'Scheduled'], ['draft', 'Drafts']] as const;

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? '');
  const status = String(params.status ?? '');
  const d = await adminDb();
  const [all, drafts] = await Promise.all([
    d.collection('posts').find(q ? { $or: [{ title: contains(q) }, { category: contains(q) }] } : {}, { projection: { html: 0 } }).sort({ publishedAt: -1, updatedAt: -1 }).toArray(),
    d.collection<{ _id: string }>('drafts').distinct('_id')
  ]);
  const posts = all.map((p) => ({ ...p, live: liveStatus(p) }) as any).filter((p) => !status || p.live === status);
  const link = (s: string) => `/admin/blog?${new URLSearchParams({ ...(q && { q }), ...(s && { status: s }) })}`;
  return (
    <>
      <Top title="Blog" help="Articles that answer questions your clients ask. Each one should lead to one service."><NewDocButton kind="posts" /></Top>
      <main className="body">
        <div className="row wrap spread" style={{ gap: 12 }}>
          <nav className="tabs" aria-label="Show">{FILTERS.map(([key, label]) => <Link key={key} href={link(key)} aria-current={status === key ? 'page' : undefined}>{label}</Link>)}</nav>
          <Form action="/admin/blog" className="row">{status && <input type="hidden" name="status" value={status} />}<div className="search"><Icon name="find" size={18} /><input className="input" type="search" name="q" defaultValue={q} placeholder="Search posts" aria-label="Search posts" /></div><button className="btn">Search</button></Form>
        </div>
        <section className="panel">
          {posts.length ? (
            <table className="table fold">
              <thead><tr><th>Post</th><th>Category</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {posts.map((p) => (
                  <tr key={String(p._id)}>
                    <td className="full"><Link className="name-link" href={`/admin/blog/${p._id}`}>{p.title}</Link></td>
                    <td className="off-phone">{p.category}</td>
                    <td><span className="row wrap" style={{ gap: 6 }}><StatusPill status={p.live} />{drafts.includes(`posts:${p._id}`) && <span className="pill warn">Changes waiting</span>}</span></td>
                    <td className="muted small">{p.publishedAt ? formatTime(p.publishedAt) : 'No date yet'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="empty">{q || status ? 'No post matches.' : 'No posts yet. Write the first one.'}</p>}
        </section>
      </main>
    </>
  );
}
