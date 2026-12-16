'use client';
import Link from 'next/link';
import { useState } from 'react';
import { blankFor, SECTIONS } from '@/cms/sections';
import type { Page, Section } from '@/cms/types';
import { PAGE_KINDS } from '@/lib/admin/page-kinds';
import type { Naming } from '@/lib/admin/seo-rules';
import { Fields } from './Fields';
import { useFeedback } from './Feedback';
import { Help } from './Help';
import { History } from './History';
import { Icon } from './Icon';
import { Field, Select, TextInput } from './Inputs';
import { More } from './More';
import { NewDocDialog } from './NewDoc';
import { Preview } from './Preview';
import { AddSection, SectionList } from './SectionList';
import { SeoForm } from './SeoForm';
import { Top } from './Shell';
import { StatusPill } from './StatusPill';
import { useDoc, type DocStart } from './useDoc';
import { useWide } from './useWide';

type Content = Pick<Page, 'path' | 'name' | 'kind' | 'sections' | 'seo'>;
type Tab = 'sections' | 'google' | 'page' | 'preview';

const SHARED: Record<string, { label: string; href: string }> = {
  services: { label: 'Services', href: '/admin/content/services' }, projects: { label: 'Projects', href: '/admin/content/projects' }, testimonials: { label: 'Reviews', href: '/admin/content/testimonials' },
  technologies: { label: 'Technologies', href: '/admin/content/technologies' }, posts: { label: 'Blog', href: '/admin/blog' }, settings: { label: 'Settings', href: '/admin/settings' }, jobs: { label: 'Vacancies', href: '/admin/careers/vacancies' }
};

export function PageEditor({ start, siteUrl, naming }: { start: DocStart<Content>; siteUrl: string; naming: Naming }) {
  const { say } = useFeedback();
  const { content, setContent, meta, dirty, busy, save, discard, unpublish, remove } = useDoc('pages', start);
  const [tab, setTab] = useState<Tab>('sections');
  const [openId, setOpenId] = useState<string | null>(null);
  const [popup, setPopup] = useState<'add' | 'history' | 'copy' | null>(null);
  const wide = useWide();

  const set = (part: Partial<Content>) => setContent((c) => ({ ...c, ...part }));
  const { sections } = content;
  const isHome = content.kind === 'home';
  const open = sections.find((s) => s.id === openId);
  const view: Tab = wide && tab === 'preview' ? 'sections' : tab;

  const removeSection = (index: number) => {
    const gone = sections[index];
    set({ sections: sections.toSpliced(index, 1) });
    setOpenId(null);
    say(`${SECTIONS[gone.type].label} deleted.`, { label: 'Undo', run: () => setContent((c) => ({ ...c, sections: c.sections.toSpliced(index, 0, gone) })) });
  };
  const addSection = (type: string) => {
    const s: Section = { id: crypto.randomUUID().slice(0, 8), type, data: blankFor(SECTIONS[type].fields) };
    set({ sections: [...sections, s] });
    setOpenId(s.id);
    setPopup(null);
  };
  const tabs: [Tab, string][] = [['sections', 'Sections'], ['google', 'Google'], ['page', 'Details'], ...(wide ? [] : [['preview', 'Preview'] as [Tab, string]])];

  return (
    <>
      <Top many title={content.name || 'Page'} back={{ href: '/admin/pages', label: 'All pages' }} badge={<StatusPill status={meta.status} />}>
        <More>
          {meta.status === 'published' && <a href={siteUrl + start.content.path} target="_blank" rel="noreferrer"><Icon name="out" size={18} />See it on the website</a>}
          <button type="button" onClick={() => setPopup('history')}><Icon name="clock" size={18} />Earlier versions</button>
          <button type="button" onClick={() => setPopup('copy')}><Icon name="copy" size={18} />Copy this page</button>
          {!isHome && meta.status === 'published' && <button type="button" onClick={unpublish}><Icon name="eyeOff" size={18} />Take off the website</button>}
          {!isHome && <button type="button" className="danger" onClick={remove}><Icon name="trash" size={18} />Delete this page</button>}
        </More>
        <button type="button" className="btn" disabled={busy || !dirty} onClick={() => save(false)}>Save draft</button>
        <button type="button" className="btn main" disabled={busy || (!dirty && meta.status === 'published' && !meta.hasDraft)} onClick={() => save(true)}>Publish</button>
      </Top>
      <main className="body">
        {meta.hasDraft && <div className="note warn"><span className="grow">This page has saved changes that visitors cannot see yet. Press Publish to show them.</span><button type="button" className="link-btn" onClick={discard}>Drop these changes</button></div>}
        <div className="editor">
          <div className="editor-side">
            <div className="tabs" role="tablist">
              {tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => { setTab(key); setOpenId(null); }}>{label}</button>)}
            </div>

            {view === 'sections' && !open && (
              <>
                <SectionList sections={sections} onChange={(s) => set({ sections: s })} onOpen={setOpenId} onRemove={removeSection} />
                {!sections.length && <div className="panel empty">This page is empty. Add the first section.</div>}
                <button type="button" className="btn" onClick={() => setPopup('add')}><Icon name="plus" size={18} />Add a section</button>
              </>
            )}

            {view === 'sections' && open && (
              <section className="panel">
                <div className="panel-head" style={{ paddingLeft: 12 }}>
                  <button type="button" className="icon-btn" aria-label="Back to all sections" title="Back to all sections" onClick={() => setOpenId(null)}><Icon name="back" /></button>
                  <h2>{SECTIONS[open.type].label} <Help text={SECTIONS[open.type].help} /></h2>
                </div>
                <div className="pad stack">
                  {SECTIONS[open.type].uses && <p className="note"><span>This section shows your shared list. Change the items in <Link href={SHARED[SECTIONS[open.type].uses!].href}>{SHARED[SECTIONS[open.type].uses!].label}</Link>.</span></p>}
                  {SECTIONS[open.type].fields.length > 0 && <Fields key={open.id} fields={SECTIONS[open.type].fields} value={open.data} onChange={(data) => setContent((c) => ({ ...c, sections: c.sections.map((s) => (s.id === open.id ? { ...s, data } : s)) }))} />}
                </div>
              </section>
            )}

            {view === 'google' && <section className="panel pad"><SeoForm value={content.seo} onChange={(seo) => set({ seo })} path={content.path} siteUrl={siteUrl} naming={naming} fallbackTitle={content.name} /></section>}

            {view === 'page' && (
              <section className="panel pad stack">
                <TextInput label="Name" help="Shown in this panel and in the small path above the page heading." value={content.name} onChange={(name) => set({ name })} />
                {isHome ? <p className="note">The homepage always stays at {siteUrl}/.</p> : <>
                  <Field label="Web address" help="What comes after the website name. If you change it, the old address sends visitors to the new one by itself.">{(id) => <input id={id} className="input" value={content.path} onChange={(e) => set({ path: e.target.value })} />}</Field>
                  <Select label="Kind of page" help="Keeps your pages in groups." value={content.kind} onChange={(kind) => set({ kind: kind as Page['kind'] })} options={PAGE_KINDS} />
                </>}
              </section>
            )}
          </div>
          {(wide || view === 'preview') && <Preview kind="pages" content={content} start={wide ? 'desktop' : 'phone'} />}
        </div>
      </main>
      {popup === 'add' && <AddSection onAdd={addSection} onClose={() => setPopup(null)} />}
      {popup === 'history' && <History of="pages" id={start.id} onClose={() => setPopup(null)} onOpen={(data) => { setContent(data); setOpenId(null); }} />}
      {popup === 'copy' && <NewDocDialog kind="pages" copyOf={{ id: start.id, name: content.name, kind: content.kind }} onClose={() => setPopup(null)} />}
    </>
  );
}
