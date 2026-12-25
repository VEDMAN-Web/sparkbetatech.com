import { Fragment, type ReactNode } from 'react';
import type { Section } from '@/cms/types';

import { TONES, tone } from '@/cms/fields';
import { getJobs, getPosts, getProjects, getServices, getSettings, getTechnologies, getTestimonials } from '@/lib/content';
import { A, Arrow, ArrowBack, ArrowOut, Btn, deep, Head, IconBox, Img, Scene, soft, Svg, Tick, Wrap } from './ui';
import { host, Shots } from './projects';
import { ContactForm, ContactLinks, fullAddress, telHref, GpuForm } from './contact';
import { PostCards } from './blog';
import { ApplyForm, JobCards } from './careers';

// One component for each section type in src/cms/sections.ts. `d` is what the editor saved.
type Props = { d: Record<string, any> };
type Renderer = (p: Props) => ReactNode | Promise<ReactNode>;
const rows = (v: unknown) => (Array.isArray(v) ? v : []) as Record<string, any>[];
const texts = (v: unknown) => (Array.isArray(v) ? v : []).filter(Boolean) as string[];

const SCENE_LABEL: Record<string, string> = {
  agent: 'An AI agent checks stock, answers a customer and places the order', auto: 'Invoices, sheets and emails are read and filed automatically',
  app: 'A phone app in use', web: 'A website being used', res: 'A dial reaching the agreed target', vid: 'A video being edited on a timeline',
  gpu: 'Two racks of GPU servers, one training a model and one serving it'
};
const DOTS = ['#2F86F6', '#2F86F6', '#5B5CF0', '#A24DF0', '#A24DF0', '#F2559B', '#F98A2B', '#F98A2B', '#2F9E78'];

function Checklist({ items, t, small, cross }: { items: string[]; t: number; small?: boolean; cross?: boolean }) {
  return <ul className={small ? 'do7 sm9' : 'do7'}>{items.map((x, i) => <li key={i}><Tick t={t} size={small ? 22 : 26} cross={cross} /><span>{x}</span></li>)}</ul>;
}

/* ---------- top of page ---------- */
// The same choice of drawings as in site.css: phone or computer, normal or very sharp screen
const THREADS = [['d', 'x2', '(min-width:981px) and (max-resolution:1.49dppx)'], ['d', '', '(min-width:981px) and (min-resolution:1.4901dppx)'], ['m', 'x2', '(max-width:980px) and (max-resolution:1.49dppx)'], ['m', '', '(max-width:980px) and (min-resolution:1.4901dppx)']];

export function HomeHero({ d, header }: { d: Record<string, any>; header: ReactNode }) {
  return (
    <div className="hero" data-m>
      {THREADS.flatMap(([k, x, media]) => [0, 1, 2, 3].map((n) => <link key={k + x + n} rel="preload" as="image" href={`/img/threads/${k}${n}${x}.svg`} media={media} />))}
      {header}
      <div className="w hh"><h1 className="h1">{String(d.title).split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span style={{ '--w': `${i * 55}ms` } as React.CSSProperties}>{w}</span></Fragment>)}</h1><p className="lead">{d.lead}</p>
        <div className="bt2"><Btn link={d.primary} arrow /><Btn link={d.secondary} kind="b2" /></div></div>
      <Scene name="hero" className="sc" label="Messages, invoices and spreadsheets flow into SparkBeta Tech and come out as finished work" />
      {rows(d.stats).length > 0 && <div className="w"><dl className="g4 sts">
        {rows(d.stats).map((s, i) => <div key={i} style={{ '--c': TONES[i % 4].ink } as React.CSSProperties}><dt><b>{s.value}</b></dt><dd className="m">{s.label}</dd></div>)}
      </dl></div>}
    </div>
  );
}

export function PageHero({ d, header }: { d: Record<string, any>; header: ReactNode }) {
  const t = Number(d.tone) || 0;
  const second = ({ 1: 2, 2: 3, 3: 4, 4: 5, 5: 0 } as Record<number, number>)[t] ?? 1;
  const style = { '--a': tone(t).bg, '--b': tone(second).bg } as React.CSSProperties;
  const text = <><h1 className="h1">{d.title}</h1>{d.lead && <p className="lead">{d.lead}</p>}</>;
  const buttons = (d.primary?.label || d.secondary?.label) && <div className="bt2"><Btn link={d.primary} arrow /><Btn link={d.secondary} kind="b2" /></div>;
  if (d.align === 'center' || !d.scene || d.scene === 'none') return <section className="h9 ctr" style={style}>{header}<div className="w">{text}{buttons}</div></section>;
  return (
    <section className="h9" style={style}><div className="bgt" aria-hidden="true" />{header}
      <div className="w h9g"><div>{text}{buttons}</div>
        {d.scene === 'people'
          ? <div className="hst ppl" data-m role="img" aria-label="Our team, drawn as dots" style={{ background: `linear-gradient(140deg,${tone(0).soft},${tone(2).bg})` }}>
              <span className="pp9" aria-hidden="true">{Array.from({ length: 54 }, (_, i) => <i key={i} style={{ '--c': DOTS[i % 9], animationDelay: `-${((i % 9) * 0.28 + Math.floor(i / 9) * 0.19).toFixed(2)}s` } as React.CSSProperties} />)}</span></div>
          : <div className="hst" data-m role="img" aria-label={SCENE_LABEL[d.scene]} style={deep(t)}><Scene as="span" name={d.scene} className="stg" /></div>}
      </div>
    </section>
  );
}

/* ---------- services ---------- */
async function ServicesGrid({ d }: Props) {
  return (
    <section className="sec" id={d.anchor || undefined} style={{ paddingTop: 12 }}><div className="w"><Head title={d.title} lead={d.lead} />
      <ul className="sv">{(await getServices()).map((s) => (
        <li key={s.slug} style={soft(s.tone)}>
          <span className="si" data-m role="img" aria-label={SCENE_LABEL[s.scene] ?? s.name} style={deep(s.tone)}><Scene as="span" name={s.scene} className="stg" /></span>
          <div className="tx"><h3 className="h3">{s.name}<Arrow size={20} /></h3><p className="m">{s.text}</p></div>
          <a className="slk" href={s.path} aria-label={`${s.name}, read more`} />
        </li>))}</ul>
    </div></section>
  );
}

async function ServiceLinks({ d }: Props) {
  let list = await getServices();
  const here = list.findIndex((s) => s.path === d.__path);
  if (here >= 0) list = [...list.slice(here + 1), ...list.slice(0, here)]; // start with the next one, never link to itself
  if (Number(d.limit) > 0) list = list.slice(0, Number(d.limit));
  return (
    <section className={d.short ? 'sec s-sm' : 'sec'}><div className="w"><Head title={d.title} lead={d.lead} /><div className="nx9">
      {list.map((s) => <a key={s.slug} href={s.path} style={soft(s.tone)}><IconBox icon={s.icon} t={s.tone} white /><span><b className="h4">{s.name}</b>{!d.short && <span className="m">{s.text}</span>}</span><Arrow size={20} /></a>)}
    </div></div></section>
  );
}

function TeamTabs({ d }: Props) {
  const tabs = rows(d.tabs);
  return (
    <Wrap wash><Head title={d.title} lead={d.lead} /><div data-m data-tour>
      <div className="tb" role="group" aria-label="Choose a team">{tabs.map((t, i) => <button key={i} type="button" aria-pressed={i === 0}>{t.name}</button>)}</div>
      <div className="tst">{tabs.map((t, i) => (
        <div key={i} className={i ? 'pn' : 'pn on'}>
          <div><h3 className="h3" style={{ fontSize: 25 }}>{t.title}</h3>{t.connects && <p className="m" style={{ marginTop: 6 }}>Connects to: {t.connects}</p>}
            <p className="who7" style={{ color: tone(t.tone).ink }}>What AI takes on</p>
            <ul className="do7">{texts(t.points).map((x, j) => <li key={j}><Tick t={t.tone} /><span>{x}</span></li>)}
              {t.human && <li className="me7"><i className="tk7" style={{ width: 26, height: 26, background: '#16143A', color: '#fff' }}><Svg d='<circle cx="12" cy="8.5" r="3.8"/><path d="M5 20c.8-4 3.5-5.8 7-5.8s6.2 1.8 7 5.8"/>' size={16} width={2.2} /></i><span><b style={{ fontWeight: 600 }}>Your team:</b> {t.human}</span></li>}</ul>
            <Btn link={t.cta} kind="b2" small arrow /></div>
          <div className="tsc" aria-hidden="true" style={{ background: `linear-gradient(140deg,${tone(t.tone).soft},${tone(t.tone).bg} 70%)` }} dangerouslySetInnerHTML={{ __html: sceneHtml(`team-${t.scene}`) }} />
        </div>))}</div>
    </div></Wrap>
  );
}

const RESULT_INK = ['#8A3BD0', '#C2306F', '#0D7550', '#5046D8'];
function ResultsCharts({ d }: Props) {
  const charts = rows(d.charts);
  return (
    <Wrap><div className="rs">
      <div><h2 className="h2">{d.title}</h2><p className="lead" style={{ marginTop: 14 }}>{d.lead}</p>
        <ol>{rows(d.steps).map((s, i) => <li key={i}><b style={{ background: TONES[(i + 2) % 6].bg, color: TONES[(i + 2) % 6].ink }}>{i + 1}</b><span><span className="h4" style={{ display: 'block' }}>{s.title}</span><span className="m">{s.text}</span></span></li>)}</ol></div>
      {charts.length > 0 && <div className="gr" data-m data-spin>
        {charts.map((c, i) => (
          <div key={i} className={i ? 'cp' : 'cp on'}>
            <div className="hh2"><div><p className="m sm">Example result {i + 1}</p><p className="h4">{c.title}</p></div>
              <p className="big" style={{ '--n': Number(c.value) || 0, color: RESULT_INK[i % 4] } as React.CSSProperties} data-u={/^[a-z]/i.test(c.unit ?? '') ? ` ${c.unit}` : c.unit} role="img" aria-label={`${c.value} ${c.unit}`} /></div>
            <Raw name={`result-${c.kind}`} />
            <div className="m sm" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{c.kind === 'compare' && <i className="sw9" style={{ background: '#F7C69A' }} />}{c.left}</span>
              <span style={{ color: '#A85208', fontWeight: 600 }}>{c.kind === 'compare' && <i className="sw9" style={{ background: '#5B5CF0' }} />}{c.right}</span></div>
          </div>))}
        <div className="dts" role="group" aria-label="Choose an example">{charts.map((_, i) => <button key={i} type="button" aria-label={`Example ${i + 1}`} aria-pressed={i === 0} />)}</div>
      </div>}
    </div></Wrap>
  );
}

async function TechLogos() {
  const list = await getTechnologies();
  return list.length === 0 ? null : (
    <div className="mq" data-m role="img" aria-label={`Technology we use: ${list.map((t) => t.name).join(', ')}`}><div>
      {list.map((t, i) => <span key={t.name}>{t.logo && <svg width="20" height="20" viewBox="0 0 24 24" fill={t.colour}><path id={`tl${i}`} d={t.logo} /></svg>}{t.name}</span>)}
      {list.map((t, i) => <span key={`${t.name}2`}>{t.logo && <svg width="20" height="20" viewBox="0 0 24 24" fill={t.colour}><use href={`#tl${i}`} /></svg>}{t.name}</span>)}
    </div></div>
  );
}

function Industries({ d }: Props) {
  return (
    <Wrap><Head title={d.title} lead={d.lead} />
      <div className="in7">{rows(d.items).map((x, i) => {
        const body = <><Img src={x.image} w={104} h={104} /><div><h3 className="h3">{x.title}</h3><p className="m">{x.text}</p></div></>;
        return <div key={i} style={soft(x.tone)}>{x.href ? <A href={x.href} style={{ display: 'contents' }}>{body}</A> : body}</div>;
      })}</div>
      {d.techTitle && <><p className="h4" style={{ marginTop: 44, textAlign: 'center' }}>{d.techTitle}</p><TechLogos /></>}
    </Wrap>
  );
}

const STEP_INK = [0, 1, 2, 4, 5, 3];
function Steps({ d }: Props) {
  return (
    <Wrap id={d.anchor}><Head title={d.title} lead={d.lead} />
      <ol className={d.pictures ? 'hwv' : 'hwv s9'} data-m style={rows(d.items).length < 4 ? { '--n': rows(d.items).length } as React.CSSProperties : undefined}><span className="hwl" aria-hidden="true" />
        {rows(d.items).map((x, i) => { const t = STEP_INK[i % 6]; return (
          <li key={i}>{d.pictures && i < 4 && <Scene as="span" name={`step-${i}`} className="sn" style={soft(t)} />}
            <span className="n" style={{ color: tone(t).ink, '--d': `${(i * 3.4).toFixed(1)}s` } as React.CSSProperties}>{i + 1}</span><h3 className="h3">{x.title}</h3><p className="m">{x.text}</p></li>); })}
      </ol></Wrap>
  );
}

/* ---------- proof ---------- */
async function ProjectsRail({ d }: Props) {
  return (
    <section className="sec" id={d.anchor || undefined} data-railbox><div className="w"><Head title={d.title} lead={d.lead}>
      <div className="arw de"><button type="button" className="ar" aria-label="Previous project"><ArrowBack size={20} /></button><button type="button" className="ar" aria-label="Next project"><Arrow size={20} /></button></div></Head></div>
      <div className="rail" tabIndex={0} role="region" aria-label="Our projects" data-m>
        {(await getProjects()).map((p) => <A key={p.slug} className="pj" draggable={false} href={p.url}><Shots p={p} /><span className="cp9"><span><span className="h3" style={{ display: 'block' }}>{p.name}</span><span className="m">{p.text}</span></span><span className="gob"><ArrowOut /></span></span></A>)}
      </div></section>
  );
}

async function ProjectsList() {
  return (
    <section className="sec" style={{ paddingTop: 26 }}><div className="w"><ul className="wk9">{(await getProjects()).map((p) => (
      <li key={p.slug}><A className="pj" href={p.url} aria-label={`Visit ${host(p.url)}`}><Shots p={p} to="deep" /></A>
        <div><h2 className="h3" style={{ fontSize: 27 }}>{p.name}</h2><p className="lead" style={{ margin: '8px 0 10px', color: '#16143A' }}>{p.need}</p><p className="m">{p.built}</p>
          <p className="tgs">{texts(p.tags).map((t) => <span key={t} style={{ background: tone(p.tone).bg, color: tone(p.tone).ink }}>{t}</span>)}</p>
          <A className="vs9" href={p.url}>Visit {host(p.url)}<ArrowOut /></A></div></li>))}</ul></div></section>
  );
}

async function Reviews({ d }: Props) {
  return (
    <Wrap id="reviews"><Head title={d.title} lead={d.lead} /><div className="g3 rv sw">
      {(await getTestimonials()).map((r, i) => <figure key={i} style={soft(r.tone)}><span role="img" aria-label={`${r.stars} stars`} className="st">{'★'.repeat(r.stars)}</span><blockquote>“{r.quote}”</blockquote><figcaption><b style={{ fontWeight: 600 }}>{r.who}</b><br /><span className="m sm">{r.what}</span></figcaption></figure>)}
    </div></Wrap>
  );
}

/** Video covers in a row: whole cards in line with the page, moving one by one, swipeable. */
function VideoStrip({ d }: Props) {
  const href = d.cta?.href as string | undefined;
  const reels = (
    <div className="rail reels" tabIndex={0} role="region" aria-label="Videos we made" data-m>
      {rows(d.images).map((v, i) => {
        const card = <><span className="cv"><Img src={v.image} w={210} h={373} sizes="(max-width:600px) 160px, 190px" />{href && <i className="ply" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6a1 1 0 0 0 1.52.85l11-6.800a1 1 0 0 0 0-1.700l-11-6.800A1 1 0 0 0 8 5.200z" /></svg></i>}</span>{v.alt && <b>{v.alt}</b>}</>;
        return href ? <A key={i} className="reel" href={href} draggable={false}>{card}</A> : <div key={i} className="reel">{card}</div>;
      })}
    </div>
  );
  if (!d.wide) return <Wrap><div className="vd" data-railbox><div><h2 className="h2">{d.title}</h2><p className="lead" style={{ margin: '14px 0 24px' }}>{d.lead}</p><Btn link={d.cta} /></div>{reels}</div></Wrap>;
  return (
    <section className="sec" data-railbox><div className="w"><Head title={d.title} lead={d.lead}>
      <div className="arw de"><button type="button" className="ar" aria-label="Previous video"><ArrowBack size={20} /></button><button type="button" className="ar" aria-label="Next video"><Arrow size={20} /></button></div></Head>{reels}</div></section>
  );
}

function Brands({ d }: Props) {
  return <Wrap><Head title={d.title} /><div className="nx9 two">{rows(d.items).map((b, i) => <A key={i} href={b.href} style={soft(b.tone)}><IconBox icon={b.icon} t={b.tone} white /><span><b className="h4">{b.title}</b><span className="m">{b.text}</span></span><ArrowOut /></A>)}</div></Wrap>;
}

async function Tools({ d }: Props) {
  const known = new Map((await getTechnologies()).map((t) => [t.name.toLowerCase(), t]));
  return (
    <section className="sec s-sm"><div className="w"><p className="h4" style={{ textAlign: 'center' }}>{d.title}</p><ul className="tl9">
      {texts(d.items).map((n) => { const t = known.get(n.toLowerCase()); return <li key={n}><span>{t?.logo && <svg width="20" height="20" viewBox="0 0 24 24" fill={t.colour} aria-hidden="true"><path d={t.logo} /></svg>}{n}</span></li>; })}
    </ul></div></section>
  );
}

/* ---------- text ---------- */
function SplitList({ d }: Props) {
  const text = <div className="gt9">{d.tag && <p className="gx-tag" data-m><i aria-hidden="true" />{d.tag}</p>}<h2 className="h2">{d.title}</h2>{d.lead && <p className="lead">{d.lead}</p>}<Checklist items={texts(d.points)} t={d.tone} /><Btn link={d.cta} arrow /></div>;
  const left = d.side === 'left';
  return <Wrap wash={d.wash}><div className={left ? 'two9 r' : 'two9'}>{left ? <><Raw name={`panel-${d.panel}`} />{text}</> : <>{text}<Raw name={`panel-${d.panel}`} /></>}</div></Wrap>;
}
function Statement({ d }: Props) {
  return <Wrap><div className="fq9"><h2 className="h2">{d.title}</h2><div className="why9">{d.strong && <p className="h3">{d.strong}</p>}{texts(d.paragraphs).map((p, i) => <p className="lead" key={i}>{p}</p>)}</div></div></Wrap>;
}
function RichText({ d }: Props) {
  return <section className="sec"><div className="w"><div className="ab9">{d.title && <h2 className="h2">{d.title}</h2>}<div className="rt9" dangerouslySetInnerHTML={{ __html: d.html || '' }} /></div></div></section>;
}
function Notice({ d }: Props) {
  return <Wrap wash={d.wash}><div className="pv99" style={d.wash ? undefined : { background: 'linear-gradient(115deg,#FFF4E8,#FFF0F6 50%,#F8F0FF)' }}><IconBox icon={d.icon} t={d.tone} size={56} glyph={26} /><div><h2 className="h3">{d.title}</h2><p className="m" style={{ marginTop: 5 }}>{d.text}</p></div><Btn link={d.cta} kind={d.wash ? 'b2' : 'b1'} arrow={Boolean(d.wash)} /></div></Wrap>;
}

/* ---------- lists ---------- */
function IconList({ d }: Props) {
  return <Wrap wash={d.wash}><Head title={d.title} lead={d.lead} /><ul className="it9 n3">{rows(d.items).map((x, i) => <li key={i}><IconBox icon={x.icon} t={x.tone} /><div><h3 className="h4">{x.title}</h3><p className="m">{x.text}</p></div></li>)}</ul></Wrap>;
}
function Cards({ d }: Props) {
  return (
    <Wrap wash={d.wash}><Head title={d.title} lead={d.lead} /><div className="g3 rv9">{rows(d.items).map((c, i) => {
      const points = texts(c.points), ink = tone(c.tone).ink;
      if (points.length) return <div className="pnl9" key={i} style={soft(c.tone)}><h3 className="h4" style={{ color: ink }}>{c.title}</h3><Checklist items={points} t={c.tone} small cross={c.crosses} /></div>;
      const num = /^(\d+)[.)]\s*(.+)$/.exec(c.title ?? '');
      const title = <h3 className="h3" style={{ fontSize: 20 }}>{num ? <><span style={{ color: ink, marginRight: 9 }}>{num[1]}</span>{num[2]}</> : c.title}</h3>;
      return <div className="pnl9" key={i} style={soft(c.tone)}>{c.icon ? <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}><IconBox icon={c.icon} t={c.tone} white />{title}</div> : title}<p className="m" style={{ marginTop: c.icon ? 12 : 7, color: '#4B4C6E' }}>{c.text}</p></div>;
    })}</div></Wrap>
  );
}
function Flow({ d }: Props) {
  return <Wrap><Head title={d.title} lead={d.lead} /><ol className="fl9" data-m><span className="ln9" aria-hidden="true"><i /></span>{rows(d.items).map((x, i) => <li key={i}><IconBox icon={x.icon} t={x.tone} size={64} glyph={30} /><b className="h4">{x.title}</b><span className="m sm">{x.text}</span><i className="rg9" style={{ color: tone(x.tone).ink, '--d': `${(i * 2.3).toFixed(1)}s` } as React.CSSProperties} /></li>)}</ol></Wrap>;
}
function WorkRows({ d }: Props) {
  return <Wrap wash={d.wash}><Head title={d.title} lead={d.lead} /><ul className="rw9">{rows(d.items).map((x, i) => <li key={i}><IconBox icon={x.icon} t={x.tone} size={44} /><span className="lq"><b>{x.title}</b><span className="m">{x.text}</span></span><span className="ft9"><em>{x.from}</em><Arrow size={20} /><em style={{ background: tone(x.tone).bg, color: tone(x.tone).ink }}>{x.to}</em></span></li>)}</ul></Wrap>;
}
function Phones({ d }: Props) {
  return <Wrap><Head title={d.title} lead={d.lead} /><ul className="phs">{rows(d.items).map((x, i) => <li key={i}><Raw name={`phone-${x.screen}`} /><h3 className="h4">{x.title}</h3><p className="m sm">{x.text}</p></li>)}</ul></Wrap>;
}
function SiteTypes({ d }: Props) {
  return <Wrap><Head title={d.title} lead={d.lead} /><ul className="ty9">{rows(d.items).map((x, i) => <li key={i}><Scene as="span" name={`wire-${x.wire}`} className="wf9" style={deep(x.tone)} /><div><h3 className="h4">{x.title}</h3><p className="m sm">{x.text}</p></div></li>)}</ul></Wrap>;
}
function Measures({ d }: Props) {
  return <Wrap><Head title={d.title} lead={d.lead} /><ul className="sx9">{rows(d.items).map((x, i) => <li key={i} style={soft(x.tone)}><div><h3 className="h4">{x.title}</h3><p className="m sm">{x.text}</p></div><Raw name={`chart-${x.chart}${i > 3 && (x.chart === 'bars' || x.chart === 'ring') ? '2' : ''}`} /></li>)}</ul></Wrap>;
}
function Compare({ d }: Props) {
  const inkA = d.strongB ? undefined : { color: '#8A3BD0' }, inkB = { color: d.strongB ? '#A85208' : '#2463D6' };
  return (
    <section className={d.wash ? 'wash' : 'sec'} id={d.anchor || undefined} style={d.wash ? undefined : { paddingTop: 20 }}><div className="w"><Head title={d.title} lead={d.lead} />
      <div className={d.strongB ? 'card9 tb9 hl' : 'card9 tb9'}><table><thead><tr><th scope="col"><span className="vh">Question</span></th><th scope="col" style={inkA}>{d.colA}</th><th scope="col" style={inkB}>{d.colB}</th></tr></thead>
        <tbody>{rows(d.rows).map((r, i) => <tr key={i}><th scope="row">{r.label}</th><td data-l={d.colA}>{r.a}</td><td data-l={d.colB}>{r.b}</td></tr>)}</tbody></table></div></div></section>
  );
}
function Languages({ d }: Props) {
  const items = texts(d.items);
  return <section className="sec" style={{ paddingTop: 20 }}><div className="w"><p className="h4" style={{ textAlign: 'center' }}>{d.title}</p><div className="mq lng" data-m role="img" aria-label={`${items[0] ?? ''} written in ${items.length} languages`}><div>{[...items, ...items].map((x, i) => <span key={i} dir="auto" style={{ background: TONES[(i % items.length) % 6].soft, boxShadow: 'none' }}>{x}</span>)}</div></div></div></section>;
}
function Faq({ d }: Props) {
  return <Wrap><div className="fq9"><h2 className="h2">{d.title}</h2><div>{rows(d.items).map((x, i) => <details key={i} open={i === 0}><summary>{x.q}<i aria-hidden="true" /></summary><p className="m">{x.a}</p></details>)}</div></div></Wrap>;
}

/* ---------- blog and contact ---------- */
async function BlogLatest({ d }: Props) {
  const posts = (await getPosts()).slice(0, Number(d.count) || 3);
  return posts.length === 0 ? null : <section className="sec bl9" id="blog"><div className="w"><Head title={d.title} lead={d.lead}><Btn link={d.cta} kind="b2" arrow /></Head><PostCards posts={posts} /></div></section>;
}
async function BlogList() {
  return <section className="sec" style={{ paddingTop: 30 }}><div className="w"><PostCards posts={await getPosts()} as="h2" /></div></section>;
}
async function JobList({ d }: Props) {
  const jobs = await getJobs();
  return <Wrap id={d.anchor || 'openings'}><Head title={d.title} lead={jobs.length ? d.lead : ''} />{jobs.length ? <JobCards jobs={jobs} /> : <p className="lead">{d.empty}</p>}</Wrap>;
}
function GpuRequest({ d }: Props) {
  return <section className="sec" id={d.anchor || 'gpu-form'}><div className="w"><div className="apl"><div><h2 className="h2">{d.title}</h2><p className="lead" style={{ marginTop: 14 }}>{d.lead}</p>{texts(d.points).length > 0 && <div style={{ marginTop: 22 }}><Checklist items={texts(d.points)} t={2} small /></div>}</div><div className="fc"><GpuForm button={d.button} /></div></div></div></section>;
}
function Apply({ d }: Props) {
  return <section className="sec" id={d.anchor || 'apply'}><div className="w"><div className="apl"><div><h2 className="h2">{d.title}</h2><p className="lead" style={{ marginTop: 14 }}>{d.lead}</p></div><div className="fc"><ApplyForm button={d.button} /></div></div></div></section>;
}
async function Location({ d }: Props) {
  const { contact: c } = await getSettings();
  const line = (k: string, v: ReactNode) => <div><dt className="h4">{k}</dt><dd className="m">{v}</dd></div>;
  return (
    <Wrap><div className="two9 r"><div className="pnl9 mp9" data-m role="img" aria-label="Illustrated map with our office marked"><Raw name="map" /><span className="pin9"><img src="/img/mark.svg" alt="" width="40" height="40" loading="lazy" /></span></div>
      <div><h2 className="h2">{d.title}</h2><dl className="dl9">{line('Office', c.mapUrl ? <A href={c.mapUrl}>{fullAddress(c)}</A> : fullAddress(c))}{line('Hours', c.hours)}{line('Phone', <a href={telHref(c.phone)}>{c.phone}</a>)}{line('Email', <a href={`mailto:${c.email}`}>{c.email}</a>)}</dl></div></div></Wrap>
  );
}
export async function ContactHero({ d, header }: { d: Record<string, any>; header: ReactNode }) {
  const { contact: c } = await getSettings();
  return (
    <section className="h9 cn9" style={{ '--a': tone(0).bg, '--b': tone(3).bg } as React.CSSProperties}><div className="bgt" aria-hidden="true" />{header}
      <div className="w h9g"><div><h1 className="h1">{d.title}</h1><p className="lead">{d.lead}</p><ContactLinks full /><p className="m sm" style={{ marginTop: 22, maxWidth: 340 }}>{fullAddress(c)}</p></div><div className="fc"><ContactForm button={d.button} full /></div></div></section>
  );
}

/* ---------- closing sections, drawn together with the footer ---------- */
export function ContactBlock({ d }: { d: Record<string, any> }) {
  return <section className="w cg" id={d.anchor || undefined}><div><h2 className="h1" style={{ fontSize: 'clamp(36px,calc(4.2*var(--vw)),60px)' }}>{d.title}</h2><p className="lead" style={{ marginTop: 18, maxWidth: 460 }}>{d.lead}</p><ContactLinks /></div><div className="fc"><ContactForm button={d.button} /></div></section>;
}
export function Cta({ d }: { d: Record<string, any> }) {
  return <section className="w ctb"><h2 className="h1">{d.title}</h2><p className="lead">{d.lead}</p><Btn link={d.cta} arrow /></section>;
}

/* ---------- helpers ---------- */
import { SCENES } from './scenes';
const sceneHtml = (name: string) => SCENES[name] ?? '';
/** Drawings whose outer element belongs to the layout, so no wrapper may be added in between. */
function Raw({ name }: { name: string }) {
  return sceneHtml(name) ? <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: sceneHtml(name) }} /> : null;
}

const MAP: Record<string, Renderer> = {
  servicesGrid: ServicesGrid, serviceLinks: ServiceLinks, teamTabs: TeamTabs, resultsCharts: ResultsCharts, industries: Industries, steps: Steps,
  projectsRail: ProjectsRail, projectsList: ProjectsList, reviews: Reviews, videoStrip: VideoStrip, brands: Brands, tools: Tools,
  splitList: SplitList, statement: Statement, richText: RichText, notice: Notice,
  iconList: IconList, cards: Cards, flow: Flow, workRows: WorkRows, phones: Phones, siteTypes: SiteTypes, measures: Measures, compare: Compare, languages: Languages, faq: Faq,
  jobList: JobList, applyForm: Apply, gpuForm: GpuRequest,
  blogLatest: BlogLatest, blogList: BlogList, location: Location
};
export function renderSection(s: Section, path: string) {
  const C = MAP[s.type] as (p: Props) => ReactNode;
  return C ? <C key={s.id} d={{ ...s.data, __path: path }} /> : null;
}
