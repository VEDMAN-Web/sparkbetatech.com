'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call } from './api';
import { useFeedback, useSafeSave } from './Feedback';
import { forgetSiteLinks } from './links';
import { useUnsaved } from './useUnsaved';

export type DocStatus = 'published' | 'draft' | 'scheduled';
export type DocStart<T> = { id: string; content: T; version: string; status: DocStatus; hasDraft: boolean };

/** Everything the page editor and the post editor share: changes, saving, publishing, deleting. */
export function useDoc<T>(kind: 'pages' | 'posts', start: DocStart<T>) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const safeSave = useSafeSave();
  const [content, setContent] = useState(start.content);
  const [saved, setSaved] = useState(() => JSON.stringify(start.content));
  const [meta, setMeta] = useState({ version: start.version, status: start.status, hasDraft: start.hasDraft });
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(content) !== saved;
  useUnsaved(dirty);

  const thing = kind === 'pages' ? 'page' : 'post';
  const home = kind === 'pages' ? '/admin/pages' : '/admin/blog';

  const save = async (publish: boolean) => {
    setBusy(true);
    const sent = content;
    const done = await safeSave((force) => call('PUT', `${kind}/${start.id}`, { content: sent, base: meta.version, publish, force }));
    setBusy(false);
    if (!done) return;
    setMeta({ version: done.version, status: done.status, hasDraft: done.hasDraft });
    // The server fills in the date when a post is published for the first time.
    const now = kind === 'posts' && done.publishedAt && !(sent as any).publishedAt && publish ? { ...sent, publishedAt: done.publishedAt } : sent;
    setSaved(JSON.stringify(now));
    setContent((c) => (c === sent ? now : c));
    forgetSiteLinks();
    say(!publish ? (done.hasDraft ? 'Saved. Visitors still see the old version until you publish.' : 'Draft saved.') : done.status === 'scheduled' ? 'Scheduled.' : 'Published. The website shows it now.');
    router.refresh();
  };

  const act = async (run: () => Promise<unknown>, after: string) => {
    try { await run(); } catch (err) { return fail(err); }
    window.dispatchEvent(new Event('discard-changes'));
    forgetSiteLinks();
    location.href = after;
  };
  const here = `${home}/${start.id}`;
  const discard = async () => {
    if (await ask('Drop the unpublished changes?', `This brings back the version that is on the website now.`, [{ label: 'Drop changes', value: true, kind: 'danger' }])) act(() => call('PATCH', `${kind}/${start.id}`, { action: 'discard' }), here);
  };
  const unpublish = async () => {
    if (await ask(`Take this ${thing} off the website?`, `Visitors will not be able to open it. You keep it here as a draft and can publish it again.`, [{ label: 'Take it off', value: true, kind: 'danger' }])) act(() => call('PATCH', `${kind}/${start.id}`, { action: 'unpublish' }), here);
  };
  const remove = async () => {
    if (await ask(`Delete this ${thing}?`, `This cannot be undone. ${meta.status === 'published' ? 'Visitors will not find it any more. You can send them to another page under SEO, Redirects.' : ''}`, [{ label: 'Delete', value: true, kind: 'danger' }])) act(() => call('DELETE', `${kind}/${start.id}`), home);
  };
  return { content, setContent, meta, dirty, busy, save, discard, unpublish, remove };
}
