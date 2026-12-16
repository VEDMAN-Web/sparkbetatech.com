'use client';
import { useEffect, useRef, useState } from 'react';
import type { Media } from '@/cms/types';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback } from './Feedback';
import { Icon } from './Icon';
import { Thumb } from './Thumb';

export type MediaItem = Media & { _id: string };
export const mediaUrl = (m: { file: string }) => `/media/${m.file}`;

/** Uploads one or more pictures and gives back the ones that worked. */
export function UploadButton({ onDone, main, multiple }: { onDone: (items: MediaItem[]) => void; main?: boolean; multiple?: boolean }) {
  const { fail } = useFeedback();
  const input = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(0);
  const upload = async (files: File[]) => {
    const done: MediaItem[] = [];
    for (const [i, file] of files.entries()) {
      setLeft(files.length - i);
      const form = new FormData();
      form.set('file', file);
      try { done.push(await call('POST', 'media', form)); } catch (err) { fail(new Error(`${file.name}: ${(err as Error).message}`)); }
    }
    setLeft(0);
    if (input.current) input.current.value = '';
    if (done.length) onDone(done);
  };
  return (
    <>
      <button type="button" className={main ? 'btn main' : 'btn'} disabled={left > 0} onClick={() => input.current?.click()}><Icon name="upload" size={18} />{left ? `Uploading ${left}…` : multiple ? 'Upload pictures' : 'Upload a picture'}</button>
      <input ref={input} type="file" hidden multiple={multiple} accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => upload([...(e.target.files ?? [])])} />
    </>
  );
}

export function MediaGrid({ items, onPick }: { items: MediaItem[]; onPick: (m: MediaItem) => void }) {
  return (
    <div className="media">
      {items.map((m) => (
        <button key={m._id} type="button" onClick={() => onPick(m)}>
          <Thumb className="shot" src={mediaUrl(m)} alt={m.alt} />
          <span className="cap cut">{m.alt || m.name}</span>
        </button>
      ))}
    </div>
  );
}

export function MediaPicker({ onPick, onClose }: { onPick: (m: MediaItem) => void; onClose: () => void }) {
  const { fail } = useFeedback();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [found, setFound] = useState<{ items: MediaItem[]; pages: number } | null>(null);
  useEffect(() => {
    let old = false;
    const timer = setTimeout(() => {
      call('GET', `media?q=${encodeURIComponent(q)}&page=${page}`).then((r) => { if (!old) setFound((was) => (page > 1 && was ? { ...r, items: [...was.items, ...r.items] } : r)); }, fail);
    }, q ? 250 : 0);
    return () => { old = true; clearTimeout(timer); };
  }, [q, page, fail]);
  return (
    <Dialog title="Choose a picture" onClose={onClose} wide>
      <div className="stack">
        <div className="row wrap">
          <div className="search"><Icon name="find" size={18} /><input className="input" type="search" aria-label="Search pictures" placeholder="Search pictures" value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} /></div>
          <UploadButton onDone={(items) => onPick(items[0])} />
        </div>
        {found && (found.items.length ? <MediaGrid items={found.items} onPick={onPick} /> : <p className="empty">{q ? 'No picture matches this search.' : 'No pictures yet. Upload the first one.'}</p>)}
        {found && page < found.pages && <button type="button" className="btn" onClick={() => setPage(page + 1)}>Show more</button>}
      </div>
    </Dialog>
  );
}
