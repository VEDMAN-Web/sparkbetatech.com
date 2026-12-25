import Form from 'next/form';
import Link from 'next/link';
import { Icon } from '@/components/admin/Icon';
import { LeadPill } from '@/components/admin/LeadPill';
import { Pager } from '@/components/admin/Pager';
import { Top } from '@/components/admin/Shell';
import { requireUser } from '@/lib/admin/auth';
import { formatTime } from '@/lib/admin/format';
import { findLeads } from '@/lib/admin/leads';
import { LEAD_STATUS } from '@/lib/admin/leads-defs';
import { pageNumber } from '@/lib/admin/paging';

export const metadata = { title: 'Enquiries' };

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  await requireUser();
  const params = await searchParams;
  const q = String(params.q ?? '');
  const status = String(params.status ?? '');
  const page = pageNumber(params.page);
  const { items, total, pages, counts } = await findLeads(status, q, page);
  const query = (next: Record<string, string>) => new URLSearchParams(Object.entries({ q, status, ...next }).filter(([, v]) => v));
  return (
    <>
      <Top title="Enquiries" help="Messages people sent through the forms on the website.">
        <a className="btn" href={`/api/admin/leads/export?${query({})}`} download>Download list</a>
      </Top>
      <main className="body">
        <div className="row wrap spread" style={{ gap: 12 }}>
          <nav className="tabs" aria-label="Show">
            <Link prefetch={false} href={`/admin/enquiries?${query({ status: '' })}`} aria-current={!status ? 'page' : undefined}>All</Link>
            {Object.entries(LEAD_STATUS).map(([key, label]) => <Link prefetch={false} key={key} href={`/admin/enquiries?${query({ status: key })}`} aria-current={status === key ? 'page' : undefined}>{label}<span>{counts[key] ?? 0}</span></Link>)}
          </nav>
          <Form action="/admin/enquiries" className="row">{status && <input type="hidden" name="status" value={status} />}<div className="search"><Icon name="find" size={18} /><input className="input" type="search" name="q" defaultValue={q} placeholder="Name, email or words" aria-label="Search enquiries" /></div><button className="btn">Search</button></Form>
        </div>
        <section className="panel">
          {items.length ? (
            <table className="table fold">
              <thead><tr><th>Name</th><th>Needs</th><th>From page</th><th>Status</th><th>Received</th></tr></thead>
              <tbody>
                {items.map((l) => (
                  <tr key={String(l._id)}>
                    <td><Link prefetch={false} className="name-link" href={`/admin/enquiries/${l._id}`}>{l.name}</Link><div className="muted small cut">{l.company || l.email}</div></td>
                    <td className="off-phone">{l.need || 'Not said'}</td>
                    <td className="off-phone muted">{l.page}</td>
                    <td><LeadPill status={l.status} /></td>
                    <td className="muted small full">{formatTime(l.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="empty">{q || status ? 'No enquiry matches.' : 'No enquiries yet. They appear here as soon as someone fills in a form on the website.'}</p>}
        </section>
        <Pager page={page} pages={pages} total={total} unit="enquiry" units="enquiries" href={(n) => `/admin/enquiries?${query({ page: String(n) })}`} />
      </main>
    </>
  );
}
