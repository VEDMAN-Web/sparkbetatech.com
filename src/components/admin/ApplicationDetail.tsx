'use client';
import { useRouter } from 'next/navigation';
import type { Application } from '@/cms/types';
import { APPLICATION_STATUS, APPLICATION_TONE } from '@/lib/admin/applications-defs';
import { fileSize, formatTime } from '@/lib/admin/format';
import { call } from './api';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { Top } from './Shell';
import { digits, FactRow, TeamNotes } from './TeamNotes';

export function ApplicationDetail({ a }: { a: Application & { _id: string } }) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const update = async (body: object, done: string) => {
    try { await call('PATCH', `applications/${a._id}`, body); say(done); router.refresh(); return true; } catch (err) { fail(err); return false; }
  };
  const remove = async () => {
    if (!(await ask('Delete this application?', `Everything from ${a.name} is removed, also the CV. This cannot be undone.`, [{ label: 'Delete', value: true, kind: 'danger' }]))) return;
    try { await call('DELETE', `applications/${a._id}`); router.push('/admin/careers/applications'); router.refresh(); } catch (err) { fail(err); }
  };
  const facts: [string, string][] = [['Job', a.jobTitle], ['Experience', a.level], ['Phone', a.phone], ['Email', a.email], ['City', a.city], ['Received', formatTime(a.createdAt)]];
  const word = !a.cv.file.endsWith('.pdf');
  return (
    <>
      <Top many title={a.name} back={{ href: '/admin/careers/applications', label: 'All applications' }} badge={<span className={`pill ${APPLICATION_TONE[a.status]}`}>{APPLICATION_STATUS[a.status]}</span>}>
        <button type="button" className="icon-btn lg danger" aria-label="Delete this application" title="Delete this application" onClick={remove}><Icon name="trash" /></button>
        <a className="btn" href={`mailto:${encodeURIComponent(a.email).replace('%40', '@')}?subject=${encodeURIComponent(`Your application to SparkBeta Tech: ${a.jobTitle}`)}`}><Icon name="mail" size={18} />Email</a>
        <a className="btn" href={`https://wa.me/${digits(a.phone)}`} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} />WhatsApp</a>
        <a className="btn main" href={`/api/admin/applications/${a._id}/cv`} target="_blank" rel="noreferrer"><Icon name="inv" size={18} />{word ? 'Download CV' : 'Open CV'}</a>
      </Top>
      <main className="body">
        <div className="cols">
          <section className="panel">
            <div className="panel-head"><h2>About them</h2></div>
            <div className="pad stack">
              <dl className="facts">{facts.filter(([, v]) => v).map(([label, v]) => <FactRow key={label} label={label} value={v} />)}
                {a.link && <><dt>Link</dt><dd>{/^https?:\/\//i.test(a.link) ? <a href={a.link} target="_blank" rel="noreferrer nofollow">{a.link}</a> : a.link}</dd></>}
                <FactRow label="CV" value={`${a.cv.name}, ${fileSize(a.cv.bytes)}`} /></dl>
              {a.message && <div style={{ borderTop: '1px solid var(--line)', paddingTop: 16 }}><p className="muted small">One thing they are proud of making</p><p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.message}</p></div>}
            </div>
          </section>
          <div className="stack" style={{ gap: 'var(--gap)' }}>
            <section className="panel pad">
              <div className="field">
                <label className="label" htmlFor="app-status">Which step are they at?</label>
                <select id="app-status" className="input" value={a.status} onChange={(e) => update({ status: e.target.value }, 'Status saved.')}>{Object.entries(APPLICATION_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              </div>
            </section>
            <TeamNotes notes={a.notes} onAdd={(note) => update({ note }, 'Note added.')} />
          </div>
        </div>
      </main>
    </>
  );
}
