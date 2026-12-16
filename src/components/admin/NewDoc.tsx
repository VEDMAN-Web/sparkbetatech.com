'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { slugify } from '@/lib/admin/slug';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { Field, Select, TextInput } from './Inputs';
import { forgetSiteLinks } from './links';
import { PAGE_KINDS } from '@/lib/admin/page-kinds';

const PREFIX: Record<string, string> = { service: '/services/', industry: '/industries/', company: '/', page: '/' };

/** Asks for a name (and for a page its address), then opens the editor. */
export function NewDocDialog({ kind, copyOf, onClose }: { kind: 'pages' | 'posts'; copyOf?: { id: string; name: string; kind?: string }; onClose: () => void }) {
  const router = useRouter();
  const { fail } = useFeedback();
  const [name, setName] = useState(copyOf ? `${copyOf.name} copy` : '');
  const [type, setType] = useState(copyOf?.kind && copyOf.kind !== 'home' ? copyOf.kind : 'page');
  const [path, setPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const address = path ?? `${PREFIX[type]}${slugify(name)}`;
  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await call('POST', kind, { name, path: address, kind: type, copyOf: copyOf?.id });
      forgetSiteLinks();
      router.push(`/admin/${kind === 'pages' ? 'pages' : 'blog'}/${id}`);
    } catch (err) { fail(err); setBusy(false); }
  };
  const thing = kind === 'pages' ? 'page' : 'post';
  return (
    <Dialog title={copyOf ? `Copy this ${thing}` : `New ${thing}`} onClose={onClose}>
      <form className="stack" onSubmit={create}>
        <TextInput label={kind === 'pages' ? 'Name' : 'Title'} value={name} onChange={setName} required autoFocus help={kind === 'pages' ? 'A short name, such as "AI agents". You can change it later.' : 'You can change it later.'} />
        {kind === 'pages' && <>
          {!copyOf && <Select label="Kind of page" value={type} onChange={setType} options={PAGE_KINDS} help="Keeps your pages in groups and suggests the web address." />}
          <Field label="Web address" help="What comes after sparkbetatech.com. Small letters, numbers and dashes.">{(id) => <input id={id} className="input" value={address} onChange={(e) => setPath(e.target.value)} />}</Field>
        </>}
        <p className="muted small">It starts as a draft. Visitors see it only after you publish it.</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={busy}>{copyOf ? 'Make the copy' : `Make the ${thing}`}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function NewDocButton({ kind }: { kind: 'pages' | 'posts' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn main" onClick={() => setOpen(true)}><Icon name="plus" size={18} />{kind === 'pages' ? 'New page' : 'New post'}</button>
      {open && <NewDocDialog kind={kind} onClose={() => setOpen(false)} />}
    </>
  );
}
