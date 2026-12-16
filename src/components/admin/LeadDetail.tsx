'use client';
import { useRouter } from 'next/navigation';
import type { Lead } from '@/cms/types';
import { formatTime } from '@/lib/admin/format';
import { LEAD_STATUS } from '@/lib/admin/leads-defs';
import { call } from './api';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { LeadPill } from './LeadPill';
import { Top } from './Shell';
import { digits, FactRow, TeamNotes } from './TeamNotes';

export function LeadDetail({ lead, canDelete }: { lead: Lead & { _id: string }; canDelete: boolean }) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const update = async (body: object, done: string) => {
    try { await call('PATCH', `leads/${lead._id}`, body); say(done); router.refresh(); return true; } catch (err) { fail(err); return false; }
  };
  const remove = async () => {
    if (!(await ask('Delete this enquiry?', `Everything from ${lead.name} is removed. This cannot be undone.`, [{ label: 'Delete', value: true, kind: 'danger' }]))) return;
    try { await call('DELETE', `leads/${lead._id}`); router.push('/admin/enquiries'); router.refresh(); } catch (err) { fail(err); }
  };
  const facts: [string, string | undefined][] = [
    ['Email', lead.email], ['Phone', lead.phone], ['Company', lead.company], ['Needs', lead.need], ['From page', lead.page], ['Came from', lead.referrer],
    ['Campaign', lead.utm && Object.values(lead.utm).filter(Boolean).join(', ')], ['Received', formatTime(lead.createdAt)]
  ];
  return (
    <>
      <Top many title={lead.name} back={{ href: '/admin/enquiries', label: 'All enquiries' }} badge={<LeadPill status={lead.status} />}>
        {canDelete && <button type="button" className="icon-btn lg danger" aria-label="Delete this enquiry" title="Delete this enquiry" onClick={remove}><Icon name="trash" /></button>}
        {lead.phone && <a className="btn" href={`https://wa.me/${digits(lead.phone)}`} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} />WhatsApp</a>}
        <a className="btn main" href={`mailto:${encodeURIComponent(lead.email).replace('%40', '@')}?subject=${encodeURIComponent('Your enquiry to SparkBeta Tech')}`}><Icon name="mail" size={18} />Reply by email</a>
      </Top>
      <main className="body">
        <div className="cols">
          <section className="panel">
            <div className="panel-head"><h2>Message</h2></div>
            <div className="pad stack">
              <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{lead.message || 'No message was written.'}</p>
              <dl className="facts" style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}>{facts.filter(([, v]) => v).map(([label, v]) => <FactRow key={label} label={label} value={v!} />)}</dl>
            </div>
          </section>
          <div className="stack" style={{ gap: 'var(--gap)' }}>
            <section className="panel pad">
              <div className="field">
                <label className="label" htmlFor="lead-status">Where does it stand?</label>
                <select id="lead-status" className="input" value={lead.status} onChange={(e) => update({ status: e.target.value }, 'Status saved.')}>{Object.entries(LEAD_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </div>
            </section>
            <TeamNotes notes={lead.notes} onAdd={(note) => update({ note }, 'Note added.')} />
          </div>
        </div>
      </main>
    </>
  );
}
