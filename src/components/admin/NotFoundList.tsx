'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatTime } from '@/lib/admin/format';
import { call } from './api';
import { useFeedback } from './Feedback';
import { RedirectDialog } from './RedirectsEditor';

type Row = { _id: string; hits: number; last: string; referrer?: string };

export function NotFoundList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const { say, fail } = useFeedback();
  const [open, setOpen] = useState<string | null>(null);
  const forget = async (path: string) => {
    try { await call('DELETE', 'notfound', { path }); say('Removed from this list.'); router.refresh(); } catch (err) { fail(err); }
  };
  return (
    <>
      <p className="note">Addresses people opened that do not exist. Send the useful ones to the right page, and ignore the rest.</p>
      <section className="panel">
        {rows.length ? (
          <table className="table fold">
            <thead><tr><th>Address</th><th className="right">Times</th><th>Last time</th><th>Came from</th><th><span className="sr">Actions</span></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td className="full" style={{ overflowWrap: 'anywhere', fontWeight: 600 }}>{r._id}</td>
                  <td className="right num off-phone">{r.hits}</td>
                  <td className="muted small">{formatTime(r.last)}<span className="only-small">, {r.hits} times</span></td>
                  <td className="muted small off-phone" style={{ overflowWrap: 'anywhere' }}>{r.referrer || 'Not known'}</td>
                  <td className="full"><div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn sm" onClick={() => forget(r._id)}>Ignore</button><button type="button" className="btn sm main" onClick={() => setOpen(r._id)}>Send to…</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="empty">Nothing here. Every address people opened was found.</p>}
      </section>
      {open && <RedirectDialog start={{ from: open }} onClose={() => setOpen(null)} onDone={() => { setOpen(null); router.refresh(); }} />}
    </>
  );
}
