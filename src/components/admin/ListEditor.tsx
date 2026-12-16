'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { blankFor } from '@/cms/sections';
import { LISTS, type ListName } from '@/lib/admin/list-defs';
import { call } from './api';
import { Dialog } from './Dialog';
import { useFeedback, useSafeSave } from './Feedback';
import { Fields, type Values } from './Fields';
import { Icon } from './Icon';
import { Top } from './Shell';
import { CareersTabs } from './CareersTabs';
import { moved, Sortable } from './Sortable';
import { Thumb } from './Thumb';
import { TONES } from '@/cms/fields';

type Item = Values & { _id: string; base: number; hidden?: boolean };

/** One shared list, such as Projects: order, hide, change, add and delete. */
export function ListEditor({ name, items: start, notes }: { name: ListName; items: Item[]; notes?: Record<string, { text: string; href: string }> }) {
  const def = LISTS[name];
  const router = useRouter();
  const { say, fail, ask } = useFeedback();
  const [items, setItems] = useState(start);
  const [open, setOpen] = useState<Item | 'new' | null>(null);
  useEffect(() => setItems(start), [start]);

  const words = def.careers ? { off: ' (closed)', show: 'Open', hide: 'Close', shown: 'Open. People can apply now.', hidden: 'Closed. It is no longer on the website.', instead: 'close' } : { off: ' (hidden)', show: 'Show', hide: 'Hide', shown: 'Shown on the website again.', hidden: 'Hidden on the website.', instead: 'hide' };
  const move = async (from: number, to: number) => {
    const next = moved(items, from, to);
    setItems(next);
    try { await call('PUT', `lists/${name}`, { ids: next.map((x) => x._id) }); say('New order saved.'); } catch (err) { setItems(items); fail(err); }
  };
  const toggle = async (item: Item) => {
    try { await call('PATCH', `lists/${name}/${item._id}`, { hidden: !item.hidden }); say(item.hidden ? words.shown : words.hidden); router.refresh(); } catch (err) { fail(err); }
  };
  const remove = async (item: Item) => {
    if (!(await ask(`Delete this ${def.item}?`, `"${item[def.titleKey]}" is removed from the website at once. This cannot be undone.${def.canHide ? ' You can also ${words.instead} it instead.' : ''}`, [{ label: 'Delete', value: true, kind: 'danger' }]))) return;
    try { await call('DELETE', `lists/${name}/${item._id}`); say('Deleted.'); router.refresh(); } catch (err) { fail(err); }
  };
  return (
    <>
      <Top title={def.label} help={def.help}><button type="button" className="btn main" onClick={() => setOpen('new')}><Icon name="plus" size={18} />Add {def.item}</button></Top>
      <main className="body">
        {def.careers ? <CareersTabs /> : <nav className="tabs" aria-label="Content">{Object.entries(LISTS).filter(([, l]) => !l.careers).map(([key, l]) => <Link key={key} href={`/admin/content/${key}`} aria-current={key === name ? 'page' : undefined}>{l.label}</Link>)}</nav>}
        {items.length ? (
          <div className="items">
            <Sortable ids={items.map((x) => x._id)} names={items.map((x) => x[def.titleKey])} onMove={move}>
              {(_, { index, grip, arrows }) => {
                const item = items[index];
                const title = item[def.titleKey];
                return (
                  <div className={item.hidden ? 'item off section' : 'item section'}>
                    <div className="item-head">
                      {grip}
                      <Mark name={name} item={item} />
                      <button type="button" className="item-open" onClick={() => setOpen(item)}><span className="item-name cut">{title}{item.hidden && words.off}</span>{def.textKey && <span className="item-text cut">{item[def.textKey]}</span>}</button>
                      <div className="section-tools">
                        {notes?.[item._id] && <Link className="btn sm" href={notes[item._id].href}>{notes[item._id].text}</Link>}
                        {arrows}
                        {def.canHide && <button type="button" className="icon-btn" aria-label={`${item.hidden ? words.show : words.hide} ${title}`} title={item.hidden ? words.show : words.hide} onClick={() => toggle(item)}><Icon name={item.hidden ? 'eyeOff' : 'eye'} size={18} /></button>}
                        <button type="button" className="icon-btn danger" aria-label={`Delete ${title}`} title="Delete" onClick={() => remove(item)}><Icon name="trash" size={18} /></button>
                      </div>
                    </div>
                  </div>
                );
              }}
            </Sortable>
          </div>
        ) : <p className="panel empty">Nothing here yet. Add the first {def.item}.</p>}
      </main>
      {open && <ItemDialog key={open === 'new' ? 'new' : open._id} name={name} item={open === 'new' ? null : open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); say('Saved. The website shows it now.'); router.refresh(); }} />}
    </>
  );
}

/** A small picture, icon or colour at the start of a row. */
function Mark({ name, item }: { name: ListName; item: Item }) {
  const tone = TONES[item.tone ?? 1];
  if (name === 'projects' || (name === 'authors' && item.image)) return <Thumb className="thumb mark" src={item.image} />;
  if (name === 'technologies') return <span className="thumb mark" style={{ background: '#fff' }}>{item.logo ? <svg width={22} height={22} viewBox="0 0 24 24" fill={item.colour} aria-hidden="true"><path d={item.logo} /></svg> : <i className="dot" style={{ background: item.colour }} />}</span>;
  return <span className="thumb mark" style={{ background: tone.bg, color: tone.ink, borderColor: 'transparent' }}><Icon name={name === 'services' || name === 'jobs' ? item.icon || 'team' : name === 'authors' ? 'id' : 'chat'} size={20} /></span>;
}

function ItemDialog({ name, item, onClose, onSaved }: { name: ListName; item: Item | null; onClose: () => void; onSaved: () => void }) {
  const def = LISTS[name];
  const { ask } = useFeedback();
  const safeSave = useSafeSave();
  const [value, setValue] = useState<Values>(() => item ?? { ...blankFor(def.fields), ...(name === 'testimonials' && { stars: 5 }), ...(name === 'technologies' && { colour: '#4F45DB' }), ...(name === 'jobs' && { openings: 1, city: 'Surat', icon: 'team' }) });
  const [first] = useState(value);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const done = await safeSave((force) => call(item ? 'PUT' : 'POST', item ? `lists/${name}/${item._id}` : `lists/${name}`, { item: value, base: item?.base, force }));
    setBusy(false);
    if (done) onSaved();
  };
  const close = async () => {
    if (value === first || (await ask('Close without saving?', 'Your changes are lost if you close now.', [{ label: 'Close without saving', value: true, kind: 'danger' }]))) onClose();
  };
  return (
    <Dialog title={item ? `Change ${def.item}` : `Add ${def.item}`} onClose={close} foot={<><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" className="btn main" disabled={busy} onClick={save}>Save</button></>}>
      <Fields fields={def.fields} value={value} onChange={setValue} />
    </Dialog>
  );
}
