'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { Redirect } from '@/cms/types';
import { plural } from '@/lib/admin/format';
import { AddressInput } from './AddressInput';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { Field, Select, TextInput } from './Inputs';

type Row = Redirect & { _id: string };
const CODES = [{ value: '301', label: 'Moved for good' }, { value: '302', label: 'Moved for now' }, { value: '410', label: 'Gone, nothing replaces it' }];

export function RedirectsEditor({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Partial<Row> | 'import' | null>(null);
  const shown = rows.filter((r) => `${r.from} ${r.to} ${r.note ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  const remove = async (r: Row) => {
    if (!(await ask('Delete this redirect?', `Visitors who open ${r.from} will see "page not found".`, [{ label: 'Delete', value: true, kind: 'danger' }]))) return;
    try { await call('DELETE', `redirects/${r._id}`); say('Redirect deleted.'); router.refresh(); } catch (err) { fail(err); }
  };
  const done = () => { setOpen(null); router.refresh(); };
  return (
    <>
      <div className="row wrap spread" style={{ gap: 12 }}>
        <div className="search"><Icon name="find" size={18} /><input className="input" type="search" placeholder="Search addresses" aria-label="Search redirects" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div className="row"><button type="button" className="btn" onClick={() => setOpen('import')}>Import a list</button><button type="button" className="btn main" onClick={() => setOpen({})}><Icon name="plus" size={18} />Add redirect</button></div>
      </div>
      <section className="panel">
        {shown.length ? (
          <table className="table fold">
            <thead><tr><th>Old address</th><th>Where visitors go</th><th>Kind</th><th className="right">Visits</th><th><span className="sr">Delete</span></th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r._id}>
                  <td className="full"><button type="button" className="link-btn" style={{ overflowWrap: 'anywhere' }} onClick={() => setOpen(r)}>{r.from}</button>{r.note && <div className="muted small">{r.note}</div>}</td>
                  <td className="full" style={{ overflowWrap: 'anywhere' }}>{r.to || <span className="muted">Nowhere, the page is gone</span>}</td>
                  <td><span className="pill">{CODES.find((c) => c.value === String(r.code))?.label.split(',')[0]}</span></td>
                  <td className="right num off-phone">{r.hits ?? 0}</td>
                  <td className="right"><button type="button" className="icon-btn danger" aria-label={`Delete ${r.from}`} title="Delete" onClick={() => remove(r)}><Icon name="trash" size={18} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="empty">{q ? 'No redirect matches.' : 'No redirects yet.'}</p>}
      </section>
      <p className="muted small">{plural(shown.length, 'redirect')}</p>
      {open === 'import' && <ImportDialog onClose={() => setOpen(null)} onDone={() => router.refresh()} />}
      {open && open !== 'import' && <RedirectDialog start={open} onClose={() => setOpen(null)} onDone={done} />}
    </>
  );
}

export function RedirectDialog({ start, onClose, onDone }: { start: Partial<Row>; onClose: () => void; onDone: () => void }) {
  const { say, fail } = useFeedback();
  const [from, setFrom] = useState(start.from ?? '');
  const [to, setTo] = useState(start.to ?? '');
  const [code, setCode] = useState(String(start.code ?? 301));
  const [note, setNote] = useState(start.note ?? '');
  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await call(start._id ? 'PUT' : 'POST', start._id ? `redirects/${start._id}` : 'redirects', { from, to, code: Number(code), note });
      say('Redirect saved.');
      onDone();
    } catch (err) { fail(err); }
  };
  return (
    <Dialog title={start._id ? 'Change redirect' : 'Add redirect'} onClose={onClose}>
      <form className="stack" onSubmit={save}>
        <TextInput label="Old address" help="The address that does not work any more. Only the part after the website name, for example /old-page." value={from} onChange={setFrom} required placeholder="/old-page" autoFocus={!start.from} />
        <Select label="What happened to it" help="Moved for good: Google moves its ranking to the new page. Moved for now: Google keeps the old address. Gone: Google removes it." value={code} onChange={setCode} options={CODES} />
        {code !== '410' && <Field label="Send visitors to">{(id) => <AddressInput id={id} value={to} onChange={setTo} />}</Field>}
        <TextInput label="Note (optional)" value={note} onChange={setNote} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main">Save</button></div>
      </form>
    </Dialog>
  );
}

function ImportDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { fail } = useFeedback();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ added: number; problems: string[] } | null>(null);
  const run = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { setResult(await call('POST', 'redirects/import', { text })); onDone(); } catch (err) { fail(err); }
    setBusy(false);
  };
  if (result) {
    return (
      <Dialog title="Import finished" onClose={onClose} foot={<button type="button" className="btn main" onClick={onClose}>Done</button>}>
        <div className="stack"><p>{plural(result.added, 'redirect')} added.</p>{result.problems.length > 0 && <div className="note bad"><ul className="stack" style={{ gap: 6 }}>{result.problems.map((p) => <li key={p}>{p}</li>)}</ul></div>}</div>
      </Dialog>
    );
  }
  return (
    <Dialog title="Import a list of redirects" onClose={onClose}>
      <form className="stack" onSubmit={run}>
        <p className="muted small">One redirect on each line: old address, new address, kind (301, 302 or 410). You can save a list from Excel as CSV and choose it here.</p>
        <input type="file" accept=".csv,.txt,text/csv,text/plain" aria-label="Choose a file" onChange={async (e) => setText((await e.target.files?.[0]?.text()) ?? '')} />
        <Field label="Or paste the list">{(id) => <textarea id={id} className="input" rows={8} placeholder={'/old-page, /new-page, 301\n/old-shop, , 410'} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main" disabled={busy || !text.trim()}>Import</button></div>
      </form>
    </Dialog>
  );
}
