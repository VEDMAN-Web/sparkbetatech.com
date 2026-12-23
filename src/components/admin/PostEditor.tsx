'use client';
import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import type { Post } from '@/cms/types';
import { fromLocalInput, toLocalInput } from '@/lib/admin/format';
import type { Naming } from '@/lib/admin/seo-rules';
import { AddressInput } from './AddressInput';
import { History } from './History';
import { Icon } from './Icon';
import { ImageInput } from './ImageInput';
import { Field, Group, Select, TextArea, TextInput } from './Inputs';
import { More } from './More';
import { NewDocDialog } from './NewDoc';
import { IconPicker, TonePicker } from './Pickers';
import { checkPost } from './post-checks';
import { Preview } from './Preview';
import { LinesField } from './Repeater';
import { SeoForm } from './SeoForm';
import { Top } from './Shell';
import { StatusPill } from './StatusPill';
import { useDoc, type DocStart } from './useDoc';
import { useWide } from './useWide';

const RichText = dynamic(() => import('./RichText').then((m) => m.RichText), { ssr: false, loading: () => <div className="rich" style={{ minHeight: 280 }} /> });

export type PostContent = Pick<Post, 'slug' | 'title' | 'excerpt' | 'category' | 'tone' | 'icon' | 'cover' | 'coverAlt' | 'takeaways' | 'html' | 'author' | 'service' | 'seo'> & { publishedAt: string | null };
type Props = { start: DocStart<PostContent>; authors: { value: string; label: string }[]; categories: string[]; siteUrl: string; naming: Naming };

export function PostEditor({ start, authors, categories, siteUrl, naming }: Props) {
  const { content, setContent, meta, dirty, busy, save, discard, unpublish, remove } = useDoc('posts', start);
  const [tab, setTab] = useState<'article' | 'google' | 'preview'>('article');
  const wide = useWide();
  const [popup, setPopup] = useState<'history' | 'copy' | null>(null);
  const set = (part: Partial<PostContent>) => setContent((c) => ({ ...c, ...part }));
  const checks = useMemo(() => checkPost(content, naming), [content, naming]);
  const later = !!content.publishedAt && new Date(content.publishedAt).getTime() > Date.now();

  return (
    <>
      <Top many title={content.title || 'Post'} back={{ href: '/admin/blog', label: 'All posts' }} badge={<StatusPill status={meta.status} />}>
        <More>
          {meta.status === 'published' && <a href={`${siteUrl}/blog/${start.content.slug}`} target="_blank" rel="noreferrer"><Icon name="out" size={18} />See it on the website</a>}
          <button type="button" onClick={() => setPopup('history')}><Icon name="clock" size={18} />Earlier versions</button>
          <button type="button" onClick={() => setPopup('copy')}><Icon name="copy" size={18} />Copy this post</button>
          {meta.status !== 'draft' && <button type="button" onClick={unpublish}><Icon name="eyeOff" size={18} />{meta.status === 'scheduled' ? 'Cancel the schedule' : 'Take off the website'}</button>}
          <button type="button" className="danger" onClick={remove}><Icon name="trash" size={18} />Delete this post</button>
        </More>
        <button type="button" className="btn" disabled={busy || !dirty} onClick={() => save(false)}>Save draft</button>
        <button type="button" className="btn main" disabled={busy || (!dirty && meta.status !== 'draft' && !meta.hasDraft)} onClick={() => save(true)}>{later ? 'Schedule' : 'Publish'}</button>
      </Top>
      <main className="body">
        {meta.hasDraft && <div className="note warn"><span className="grow">This post has saved changes that visitors cannot see yet. Press {later ? 'Schedule' : 'Publish'} to use them.</span><button type="button" className="link-btn" onClick={discard}>Drop these changes</button></div>}
        <div className="tabs" role="tablist">
          {([['article', 'Article'], ['google', 'Google'], ['preview', 'Preview']] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{label}</button>)}
        </div>

        {tab === 'article' && (
          <div className="write">
            <div className="stack" style={{ gap: 'var(--gap)' }}>
              <section className="panel pad stack">
                <TextInput label="Title" help="The big heading of the article. Use the words your readers would use." max={70} value={content.title} onChange={(title) => set({ title })} />
                <TextArea label="Short text" help="One or two lines shown on the blog page, under the title." max={160} rows={2} value={content.excerpt} onChange={(excerpt) => set({ excerpt })} />
                <Group label="Article" help="Use Heading for each main part. Write the way you speak to a client."><RichText value={content.html} onChange={(html) => set({ html })} /></Group>
              </section>
              <section className="panel pad"><LinesField label="In short" help="Three or so lines with the main points. Shown in a box at the top, so a busy reader gets the answer at once." itemLabel="Point" value={content.takeaways ?? []} onChange={(takeaways) => set({ takeaways })} /></section>
            </div>
            <div className="stack" style={{ gap: 'var(--gap)' }}>
              <section className="panel pad stack">
                <Field label="Date" help="Leave it empty to use the moment you publish. Choose a later date and the post goes on the website by itself at that time (India time).">{(id) => <input id={id} type="datetime-local" className="input" value={toLocalInput(content.publishedAt)} onChange={(e) => set({ publishedAt: fromLocalInput(e.target.value) })} />}</Field>
                <Select label="Author" help="Add people under Content, Authors." value={content.author} onChange={(author) => set({ author })} options={[{ value: '', label: 'Choose an author' }, ...authors]} />
                <Field label="Category" help="Choose one you already use, or write a new one.">{(id) => <><input id={id} className="input" list="categories" value={content.category} onChange={(e) => set({ category: e.target.value })} /><datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist></>}</Field>
                <Field label="Service it supports" help="The article shows a link to this service, and the service page shows the article.">{(id) => <AddressInput id={id} onlyPages value={content.service ?? ''} onChange={(service) => set({ service })} />}</Field>
                <Field label="Web address" help="What comes after /blog/. If you change it later, the old address sends visitors to the new one by itself.">{(id) => <input id={id} className="input" value={content.slug} onChange={(e) => set({ slug: e.target.value })} />}</Field>
              </section>
              <section className="panel pad stack">
                <Group label="Colour"><TonePicker label="Colour" value={content.tone} onChange={(t) => set({ tone: t as Post['tone'] })} /></Group>
                <Group label="Icon"><IconPicker value={content.icon} onChange={(icon) => set({ icon })} /></Group>
                <Group label="Cover picture (optional)" help="Shown at the top of the article. Without one, the colour and the icon are used."><ImageInput value={content.cover ?? ''} onChange={(cover, m) => set({ cover, coverAlt: m?.alt || (cover ? content.coverAlt : '') })} /></Group>
                {content.cover && <TextInput label="What the cover shows" help="Read aloud to blind visitors and used by Google." value={content.coverAlt ?? ''} onChange={(coverAlt) => set({ coverAlt })} />}
              </section>
              <section className="panel pad stack">
                <h2>Before you publish</h2>
                <ul className="checks">{checks.map((c) => <li key={c.text}><span className={c.ok ? 'mark good' : 'mark'}>{c.ok ? <Icon name="check" size={13} /> : '!'}</span><span className={c.ok ? 'muted' : ''}><span className="sr">{c.ok ? 'Done: ' : 'To do: '}</span>{c.text}</span></li>)}</ul>
              </section>
            </div>
          </div>
        )}
        {tab === 'google' && <section className="panel pad" style={{ maxWidth: 760, width: '100%', marginInline: 'auto' }}><SeoForm value={content.seo} onChange={(seo) => set({ seo })} path={`/blog/${content.slug}`} siteUrl={siteUrl} naming={naming} fallbackTitle={content.title} /></section>}
        {tab === 'preview' && <Preview kind="posts" content={content} start={wide ? 'desktop' : 'phone'} />}
      </main>
      {popup === 'history' && <History of="posts" id={start.id} onClose={() => setPopup(null)} onOpen={setContent} />}
      {popup === 'copy' && <NewDocDialog kind="posts" copyOf={{ id: start.id, name: content.title }} onClose={() => setPopup(null)} />}
    </>
  );
}
