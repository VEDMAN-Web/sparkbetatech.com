import Form from 'next/form';
import Link from 'next/link';
import { Icon } from '@/components/admin/Icon';
import { NewDocButton } from '@/components/admin/NewDoc';
import { Top } from '@/components/admin/Shell';
import { StatusPill } from '@/components/admin/StatusPill';
import { requireUser } from '@/lib/admin/auth';
import { adminDb, contains } from '@/lib/admin/db';
import { formatTime } from '@/lib/admin/format';
import { PAGE_KINDS } from '@/lib/admin/page-kinds';

export const metadata = { title: 'Pages' };

const GROUPS = [{ value: 'home', label: 'Homepage' }, ...PAGE_KINDS];
const groupName = (kind: string) => GROUPS.find((g) => g.value === kind)?.label ?? 'Other page';

export default async function PagesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser();
  const q = String((await searchParams).q ?? '');
  const d = await adminDb();
  const [pages, drafts] = await Promise.all([
    d.collection('pages').find(q ? { $or: [{ name: contains(q) }, { path: contains(q) }] } : {}, { projection: { sections: 0, seo: 0 } }).sort({ path: 1 }).toArray(),
    d.collection<{ _id: string }>('drafts').distinct('_id')
  ]);
  return (
    <>
      <Top title="Pages" help="Every page of the website except blog posts. Click a page to change it."><NewDocButton kind="pages" /></Top>
      <main className="body">
        <Form action="/admin/pages" className="row"><div className="search"><Icon name="find" size={18} /><input className="input" type="search" name="q" defaultValue={q} placeholder="Search pages" aria-label="Search pages" /></div><button className="btn">Search</button></Form>
        <section className="panel">
          {pages.length ? (
            <table className="table fold">
              <thead><tr><th>Page</th><th>Web address</th><th>Kind</th><th>Status</th><th>Last change</th></tr></thead>
              <tbody>
                {pages.map((p) => (
                  <tr key={String(p._id)}>
                    <td><Link className="name-link" href={`/admin/pages/${p._id}`}>{p.name}</Link></td>
                    <td className="muted cut full">{p.path}</td>
                    <td className="off-phone">{groupName(p.kind)}</td>
                    <td><span className="row wrap" style={{ gap: 6 }}><StatusPill status={p.status} />{drafts.includes(`pages:${p._id}`) && <span className="pill warn">Changes waiting</span>}</span></td>
                    <td className="muted small">{formatTime(p.updatedAt)}{p.updatedBy && `, ${p.updatedBy}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="empty">{q ? 'No page matches this search.' : 'No pages yet.'}</p>}
        </section>
      </main>
    </>
  );
}
