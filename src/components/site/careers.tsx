import type { ReactNode } from 'react';
import type { Job } from '@/cms/types';
import { tone } from '@/cms/fields';
import { JOB_KIND, JOB_PLACE, LEVELS } from '@/cms/jobs';
import { getJobs, getSettings } from '@/lib/content';
import { Arrow, ArrowBack, IconBox, soft, Tick } from './ui';

const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const facts = (j: Job) => [j.department, JOB_KIND[j.kind], [JOB_PLACE[j.place], j.place !== 'remote' && j.city].filter(Boolean).join(', '), j.experience].filter(Boolean) as string[];

export function JobCards({ jobs }: { jobs: Job[] }) {
  return (
    <ul className="jb">{jobs.map((j) => (
      <li key={j.slug}><a href={`/careers/${j.slug}`}><IconBox icon={j.icon || 'team'} t={j.tone} />
        <span><h3 className="h4">{j.title}</h3><span className="m sm">{facts(j).join('  ·  ')}</span></span>
        <span className="go">View and apply<Arrow size={18} /></span></a></li>))}</ul>
  );
}

export async function JobView({ job, header }: { job: Job; header: ReactNode }) {
  const { contact } = await getSettings();
  const part = (title: string, items: string[]) => items?.length > 0 && <><h2 className="h3">{title}</h2><ul className="do7 sm9">{items.map((x, i) => <li key={i}><Tick t={job.tone} size={22} /><span>{x}</span></li>)}</ul></>;
  const more: [string, string][] = [['Openings', job.openings > 1 ? String(job.openings) : ''], ['Pay', job.salary], ['Apply before', job.closes && day(job.closes)], ['Office hours', job.place === 'remote' ? '' : contact.hours.split('. ')[0]]];
  return (
    <>
      <section className="h9 ctr" style={{ '--a': tone(job.tone).bg, '--b': tone(Number(job.tone) + 1).bg } as React.CSSProperties}>{header}
        <div className="w"><div className="ah9"><a className="vs9" href="/careers"><ArrowBack size={20} />All vacancies</a><h1 className="h1">{job.title}</h1>
          <p className="tgs">{facts(job).map((f) => <span key={f} style={{ background: '#fff', color: tone(job.tone).ink }}>{f}</span>)}</p><p style={{ marginTop: 22 }}><a className="b b1" href="#apply">Apply now<Arrow /></a></p></div></div></section>
      <main id="main"><section className="sec jv"><div className="w"><div className="apl">
        <div><p className="lead" style={{ whiteSpace: 'pre-line' }}>{job.text}</p>{part('What you will do', job.duties)}{part('What we look for', job.needs)}{part('Good to have', job.plus)}
          {more.some(([, v]) => v) && <dl className="pnl9 jf" style={soft(job.tone)}>{more.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="m sm">{k}</dt><dd className="h4">{v}</dd></div>)}</dl>}</div>
        <div className="fc" id="apply"><h2 className="h3" style={{ marginBottom: 16 }}>Apply for this job</h2><ApplyForm job={job} /></div>
      </div></div></section></main>
    </>
  );
}

/** Sends the CV to /api/apply. It also works without JavaScript. */
export async function ApplyForm({ job, button }: { job?: Job; button?: string }) {
  const [jobs, { contact }] = await Promise.all([getJobs(), getSettings()]);
  const input = (label: string, name: string, type: string, autoComplete: string, required = false) => (
    <label className="fl">{label}<input className="in" type={type} name={name} autoComplete={autoComplete} maxLength={160} required={required} /></label>
  );
  return (
    <form className="form" aria-label="Job application" action="/api/apply" method="post" encType="multipart/form-data" data-apply>
      <div className="f2">{input('Your name', 'name', 'text', 'name', true)}{input('Phone or WhatsApp', 'phone', 'tel', 'tel', true)}</div>
      <div className="f2">{input('Email', 'email', 'email', 'email', true)}{input('Your city', 'city', 'text', 'address-level2')}</div>
      <div className="f2">
        {job ? <input type="hidden" name="job" value={job.slug} />
          : <label className="fl">Job<select className="in" name="job">{jobs.map((j) => <option key={j.slug} value={j.slug}>{j.title}</option>)}<option value="">Any job that fits me</option></select></label>}
        <label className="fl">Experience<select className="in" name="level">{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></label>
        {job && input('Portfolio or LinkedIn link', 'link', 'text', 'url')}
      </div>
      {!job && input('Portfolio, GitHub or LinkedIn link', 'link', 'text', 'url')}
      <label className="fl">Your CV (PDF or Word, up to 5 MB)<input className="in fi" type="file" name="cv" required accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" /></label>
      <label className="fl">One thing you are proud of making<textarea className="in" name="message" rows={3} maxLength={3000} style={{ height: 'auto', paddingTop: 14, resize: 'vertical' }} /></label>
      <label className="hp" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button className="b b1" type="submit" style={{ width: '100%' }}>{button || 'Send application'}<Arrow /></button>
      <p className="say" role="status" />
      <p className="m sm nt">Only our hiring team sees your details, as our <a href="/privacy-policy">Privacy Policy</a> explains. You can also write to <a href={`mailto:${contact.careersEmail}`}>{contact.careersEmail}</a>.</p>
    </form>
  );
}
