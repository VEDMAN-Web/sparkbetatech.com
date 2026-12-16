'use client';
import { useEffect, useState } from 'react';
import { call } from './api';
import { useFeedback } from './Feedback';
import { MediaPicker, mediaUrl, type MediaItem } from './MediaPicker';
import { Thumb } from './Thumb';

/** A picture field: shows it, changes it, and lets you describe it. */
export function ImageInput({ id, value, onChange }: { id?: string; value: string; onChange: (v: string, picked?: MediaItem) => void }) {
  const { fail } = useFeedback();
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState<MediaItem | null>(null);
  const file = value.startsWith('/media/') ? value.slice(7) : '';

  useEffect(() => {
    if (!file || item?.file === file) return;
    let old = false;
    call('GET', `media?file=${file}`).then((r) => { if (!old) setItem(r.items[0] ?? null); }, () => {});
    return () => { old = true; };
  }, [file, item]);

  const saveAlt = () => { if (item) call('PATCH', `media/${item._id}`, { alt: item.alt }).catch(fail); };
  return (
    <div className="pic">
      <Thumb src={value} />
      <div className="stack grow" style={{ gap: 8 }}>
        <div className="row">
          <button id={id} type="button" className="btn sm" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose a picture'}</button>
          {value && <button type="button" className="btn sm" onClick={() => onChange('')}>Remove</button>}
        </div>
        {file && item?.file === file && <input className="input" aria-label="What the picture shows" placeholder="What does it show? For blind visitors and Google" value={item.alt} onChange={(e) => setItem({ ...item, alt: e.target.value })} onBlur={saveAlt} />}
      </div>
      {open && <MediaPicker onClose={() => setOpen(false)} onPick={(m) => { setItem(m); onChange(mediaUrl(m), m); setOpen(false); }} />}
    </div>
  );
}
