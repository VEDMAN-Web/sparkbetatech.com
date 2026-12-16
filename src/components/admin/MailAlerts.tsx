'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { formatTime } from '@/lib/admin/format';
import { call } from './api';
import { useFeedback } from './Feedback';
import { Help } from './Help';
import { TextInput } from './Inputs';

type State = { ready: boolean; from: string; last: { at: string; ok: boolean; text: string } | null };
type Result = { ok: boolean; text: string };

/** Emails to the team about new applications and enquiries. */
export function MailAlerts() {
  const { say, fail } = useFeedback();
  const [state, setState] = useState<State | null>(null);
  const [key, setKey] = useState('');
  const [from, setFrom] = useState('');
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<{ application: Result; enquiry: Result } | null>(null);
  const load = () => call<State>('GET', 'mail').then((s) => { setState(s); setFrom(s.from); }, fail);
  useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const run = async (work: () => Promise<void>) => { setBusy(true); try { await work(); await load(); } catch (err) { fail(err); } setBusy(false); };
  const save = (e: FormEvent) => { e.preventDefault(); void run(async () => { await call('PUT', 'mail', { key, from }); setKey(''); say('Saved.'); }); };
  const send = () => run(async () => setTest(await call('POST', 'mail')));
  if (!state) return <section className="panel pad"><p className="muted">Loading…</p></section>;
  return (
    <section className="panel">
      <div className="panel-head"><h2>Email alerts <Help text="Job applications go to the careers email, enquiries to the main email. You can change both addresses under Contact. Everything is always saved here too, with or without an email." /></h2><span className={`pill ${state.ready ? 'good' : 'warn'}`}>{state.ready ? 'On' : 'Not set up'}</span></div>
      <form className="pad stack" onSubmit={save}>
        {!state.ready && <ol className="stack" style={{ gap: 6, paddingLeft: 20, listStyle: 'decimal' }}>
          <li>Open <a href="https://resend.com/signup" target="_blank" rel="noreferrer">resend.com</a> and make a free account with the email that should get the alerts.</li>
          <li>Click <b>API Keys</b>, then <b>Create API Key</b>, and copy the key.</li>
          <li>Paste it below, click <b>Save</b>, then <b>Send a test</b>.</li>
        </ol>}
        <TextInput label="Resend key" type="password" autoComplete="off" placeholder={state.ready ? 'Saved. Paste a new one to replace it.' : 're_…'} help="It is kept secret. Nobody can read it here again, also not you." value={key} onChange={setKey} />
        <TextInput label="Send from (optional)" type="email" placeholder="alerts@sparkbetatech.com" help="Works after your domain is added in Resend. Leave it empty until then: the alerts then only reach the email of your Resend account." value={from} onChange={setFrom} />
        <div className="row wrap" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn" disabled={busy || !state.ready} onClick={send}>Send a test</button><button className="btn main" disabled={busy || (!key && from === state.from)}>Save</button></div>
        {test ? <dl className="facts" role="status"><dt>Applications</dt><dd>{test.application.text}</dd><dt>Enquiries</dt><dd>{test.enquiry.text}</dd></dl>
          : state.last && <p className="muted small">Last email, {formatTime(state.last.at)}: {state.last.text}</p>}
      </form>
    </section>
  );
}
