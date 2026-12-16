import Link from 'next/link';
import { Help } from '@/components/admin/Help';
import { StatusPill } from '@/components/admin/StatusPill';
import { requireUser } from '@/lib/admin/auth';
import { plural } from '@/lib/admin/format';
import { seoOverview } from '@/lib/admin/seo';
import { DESCRIPTION, lengthNote, TITLE } from '@/lib/admin/seo-rules';
import type { DocStatus } from '@/components/admin/useDoc';

export const metadata = { title: 'SEO' };

const Length = ({ value, rule }: { value: string; rule: typeof TITLE }) => {
  const { state, text } = lengthNote(value.length, rule);
  return <span className={`pill ${state} num`} title={text}>{value.length}</span>;
};

export default async function SeoPage() {
  await requireUser();
  const rows = await seoOverview();
  const bad = rows.filter((r) => r.problems.length).length;
  return (
    <>
      <p className={bad ? 'note warn' : 'note'}>{bad ? `${plural(bad, 'page needs', 'pages need')} attention. Click a name to fix it.` : 'Everything looks good. Nothing needs fixing.'}</p>
      <section className="panel scroll-x">
        <table className="table fold">
          <thead><tr>
            <th>Page</th>
            <th><span className="row">Title <Help text="Number of letters in the Google title. 50 to 60 is best." /></span></th>
            <th><span className="row">Description <Help text="Number of letters in the Google description. 120 to 155 is best." /></span></th>
            <th><span className="row">Main heading <Help text="The big heading at the top of the page (H1). It comes from the first section of a page, or from the title of a blog post. Each page needs one." /></span></th>
            <th>What to fix</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="full">
                  <Link className="name-link" href={`/admin/${r.kind === 'pages' ? 'pages' : 'blog'}/${r.id}`}>{r.name}</Link>
                  <div className="muted small">{r.path}</div>
                </td>
                <td className="off-phone"><Length value={r.title} rule={TITLE} /></td>
                <td className="off-phone"><Length value={r.description} rule={DESCRIPTION} /></td>
                <td className="off-phone small">{r.h1 || 'Missing'}</td>
                <td className="full"><span className="row wrap" style={{ gap: 6 }}>
                  {r.status !== 'published' && <StatusPill status={r.status as DocStatus} />}
                  {r.noindex && <span className="pill">Hidden from Google</span>}
                  {r.problems.map((p) => <span key={p} className="pill bad">{p}</span>)}
                  {!r.problems.length && r.status === 'published' && !r.noindex && <span className="pill good">Good</span>}
                </span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
