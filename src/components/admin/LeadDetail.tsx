'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { Lead } from '@/cms/types';
import { formatTime } from '@/lib/admin/format';
import { LEAD_STATUS } from '@/lib/admin/leads-defs';
import { call } from './api';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { LeadPill } from './LeadPill';
import { Top } from './Shell';

const digits = (phone: string) => {
  const d = phone.replace(/\D/g, '').replace(/^00/, '');
  return d.length === 10 ? `91${d}` : d; // a number without a country code is an Indian number
};

export function LeadDetail({ lead, canDelete }: { lead: Lead & { _id: string }; canDelete: boolean }) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const [note, setNote] = useState('');
  const update = async (body: object, done: string) => {
    try { await call('PATCH', `leads/${lead._id}`, body); say(done); router.refresh(); return true; } catch (err) { fail(err); return false; }
  };
  const addNote = async (e: FormEvent) => {
    e.preventDefault();
    if (note.trim() && (await update({ note }, 'Note added.'))) setNote('');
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
            <section className="panel">
              <div className="panel-head"><h2>Notes for the team</h2></div>
              <div className="pad stack">
                <form className="stack" style={{ gap: 8 }} onSubmit={addNote}>
                  <textarea className="input" rows={3} aria-label="New note" placeholder="What was agreed, what happens next" value={note} onChange={(e) => setNote(e.target.value)} />
                  <button className="btn" style={{ alignSelf: 'flex-end' }} disabled={!note.trim()}>Add note</button>
                </form>
                {[...(lead.notes ?? [])].reverse().map((n, i) => <div key={i} className="group" style={{ gap: 4 }}><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.text}</p><span className="muted small">{n.by}, {formatTime(n.at)}</span></div>)}
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}

const FactRow = ({ label, value }: { label: string; value: string }) => <><dt>{label}</dt><dd>{value}</dd></>;
