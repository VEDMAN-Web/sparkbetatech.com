'use client';
import { useState, type FormEvent } from 'react';
import { formatTime } from '@/lib/admin/format';

export const digits = (phone: string) => {
  const d = phone.replace(/\D/g, '').replace(/^00/, '');
  return d.length === 10 ? `91${d}` : d; // a number without a country code is an Indian number
};

export const FactRow = ({ label, value }: { label: string; value: string }) => <><dt>{label}</dt><dd>{value}</dd></>;

/** Notes under an enquiry or an application, newest first. */
export function TeamNotes({ notes, onAdd }: { notes?: { text: string; by: string; at: Date | string }[]; onAdd: (note: string) => Promise<boolean> }) {
  const [note, setNote] = useState('');
  const addNote = async (e: FormEvent) => {
    e.preventDefault();
    if (note.trim() && (await onAdd(note))) setNote('');
  };
  return (
    <section className="panel">
      <div className="panel-head"><h2>Notes for the team</h2></div>
      <div className="pad stack">
        <form className="stack" style={{ gap: 8 }} onSubmit={addNote}>
          <textarea className="input" rows={3} aria-label="New note" placeholder="What was agreed, what happens next" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn" style={{ alignSelf: 'flex-end' }} disabled={!note.trim()}>Add note</button>
        </form>
        {[...(notes ?? [])].reverse().map((n, i) => <div key={i} className="group" style={{ gap: 4 }}><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{n.text}</p><span className="muted small">{n.by}, {formatTime(n.at)}</span></div>)}
      </div>
    </section>
  );
}
