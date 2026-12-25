import Form from 'next/form';
import Link from 'next/link';
import { CareersTabs } from '@/components/admin/CareersTabs';
import { Icon } from '@/components/admin/Icon';
import { Pager } from '@/components/admin/Pager';
import { Top } from '@/components/admin/Shell';
import { findApplications } from '@/lib/admin/applications';
import { APPLICATION_STATUS, APPLICATION_TONE } from '@/lib/admin/applications-defs';
import { requireUser } from '@/lib/admin/auth';
import { formatTime } from '@/lib/admin/format';
import { getList } from '@/lib/admin/lists';
import { pageNumber } from '@/lib/admin/paging';

export const metadata = { title: 'Applications' };

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; job?: string; page?: string }> }) {
  await requireUser('careers');
  const params = await searchParams;
  const [q, status, job] = [params.q, params.status, params.job].map((v) => String(v ?? ''));
  const page = pageNumber(params.page);
  const [{ items, total, pages, counts }, jobs] = await Promise.all([findApplications({ status, job, q }, page), getList('jobs')]);
  const query = (next: Record<string, string>) => new URLSearchParams(Object.entries({ q, status, job, ...next }).filter(([, v]) => v));
  const here = (next: Record<string, string>) => `/admin/careers/applications?${query(next)}`;
  return (
    <>
      <Top title="Applications" help="People who applied through the Careers pages. Open one to read it, see the CV and move it to the next step.">
        <a className="btn" href={`/api/admin/applications/export?${query({})}`} download>Download list</a>
      </Top>
      <main className="body">
        <CareersTabs />
        <div className="row wrap spread" style={{ gap: 12 }}>
          <nav className="tabs" aria-label="Show">
            <Link prefetch={false} href={here({ status: '' })} aria-current={!status ? 'page' : undefined}>All</Link>
            {Object.entries(APPLICATION_STATUS).map(([key, label]) => <Link prefetch={false} key={key} href={here({ status: key })} aria-current={status === key ? 'page' : undefined}>{label}<span>{counts[key] ?? 0}</span></Link>)}
          </nav>
          <Form action="/admin/careers/applications" className="row wrap">
            {status && <input type="hidden" name="status" value={status} />}
            <select className="input" name="job" defaultValue={job} aria-label="Job" style={{ width: 'auto', maxWidth: 220 }}><option value="">All jobs</option>{jobs.map((j) => <option key={j.slug} value={j.slug}>{j.title}</option>)}<option value="any">Any job that fits</option></select>
            <div className="search"><Icon name="find" size={18} /><input className="input" type="search" name="q" defaultValue={q} placeholder="Name, phone or city" aria-label="Search applications" /></div><button className="btn">Show</button>
          </Form>
        </div>
        <section className="panel">
          {items.length ? (
            <table className="table fold">
              <thead><tr><th>Name</th><th>Job</th><th>Experience</th><th>Status</th><th>Received</th></tr></thead>
              <tbody>
                {items.map((a) => (
                  <tr key={String(a._id)}>
                    <td><Link prefetch={false} className="name-link" href={`/admin/careers/applications/${a._id}`}>{a.name}</Link><div className="muted small cut">{[a.phone, a.city].filter(Boolean).join(', ')}</div></td>
                    <td className="off-phone">{a.jobTitle}</td>
                    <td className="off-phone muted">{a.level || 'Not said'}</td>
                    <td><span className={`pill ${APPLICATION_TONE[a.status]}`}>{APPLICATION_STATUS[a.status]}</span></td>
                    <td className="muted small full">{formatTime(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="empty">{q || status || job ? 'No application matches.' : 'No applications yet. They appear here as soon as someone applies on the website.'}</p>}
        </section>
        <Pager page={page} pages={pages} total={total} unit="application" href={(n) => here({ page: String(n) })} />
      </main>
    </>
  );
}
