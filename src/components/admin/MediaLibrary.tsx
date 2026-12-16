'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { fileSize, formatDay } from '@/lib/admin/format';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback } from './Feedback';
import { TextInput } from './Inputs';
import { MediaGrid, mediaUrl, UploadButton, type MediaItem } from './MediaPicker';
import { Thumb } from './Thumb';

export function MediaUpload() {
  const router = useRouter();
  const { say } = useFeedback();
  return <UploadButton main multiple onDone={(items) => { say(items.length === 1 ? 'Picture uploaded. Click it to describe what it shows.' : `${items.length} pictures uploaded.`); router.refresh(); }} />;
}

export function MediaLibrary({ items, siteUrl }: { items: MediaItem[]; siteUrl: string }) {
  const [open, setOpen] = useState<MediaItem | null>(null);
  return <><MediaGrid items={items} onPick={setOpen} />{open && <Detail item={open} siteUrl={siteUrl} onClose={() => setOpen(null)} />}</>;
}

function Detail({ item, siteUrl, onClose }: { item: MediaItem; siteUrl: string; onClose: () => void }) {
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const [alt, setAlt] = useState(item.alt);
  const [used, setUsed] = useState<string[] | null>(null);
  useEffect(() => { call('GET', `media/${item._id}`).then((r) => setUsed(r.used), fail); }, [item._id, fail]);

  const save = async () => {
    try { await call('PATCH', `media/${item._id}`, { alt }); say('Saved.'); onClose(); router.refresh(); } catch (err) { fail(err); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(siteUrl + mediaUrl(item)); say('Link copied.'); } catch { fail(new Error('Your browser did not allow copying.')); }
  };
  const remove = async () => {
    if (!(await ask('Delete this picture?', 'This cannot be undone.', [{ label: 'Delete', value: true, kind: 'danger' }]))) return;
    try { await call('DELETE', `media/${item._id}`); say('Picture deleted.'); onClose(); router.refresh(); } catch (err) { fail(err); }
  };
  return (
    <Dialog title="Picture" onClose={onClose} foot={<>
      <button type="button" className="btn danger" disabled={!used || used.length > 0} title={used?.length ? 'Remove it from the places below first' : undefined} onClick={remove}>Delete</button>
      <button type="button" className="btn" onClick={copy}>Copy link</button>
      <button type="button" className="btn main" onClick={save}>Save</button>
    </>}>
      <div className="stack">
        <div className="pic"><Thumb src={mediaUrl(item)} alt={item.alt} /><div className="grow"><div className="item-name cut">{item.name}</div><div className="item-text">{item.width} × {item.height}, {fileSize(item.bytes)}</div><div className="item-text">Added {formatDay(item.createdAt)}{item.by && ` by ${item.by}`}</div></div></div>
        <TextInput label="What the picture shows" help="One short line. It is read aloud to blind visitors and helps Google." max={125} value={alt} onChange={setAlt} />
        <div><h3>Where it is used</h3>{used === null ? <p className="muted small">Looking…</p> : used.length ? <ul className="small muted">{used.map((u) => <li key={u}>{u}</li>)}</ul> : <p className="muted small">Not used yet, so it can be deleted.</p>}</div>
      </div>
    </Dialog>
  );
}
