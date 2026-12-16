'use client';
import type { Seo } from '@/cms/types';
import { DESCRIPTION, fullTitle, lengthNote, TITLE, type Naming } from '@/lib/admin/seo-rules';
import { AddressInput } from './AddressInput';
import { ImageInput } from './ImageInput';
import { Field, Switch, TextArea, TextInput } from './Inputs';

type Props = { value: Seo; onChange: (v: Seo) => void; path: string; siteUrl: string; naming: Naming; fallbackTitle: string };

const cutAt = (s: string, max: number) => (s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, '')} ...` : s);

/** How the page looks in Google, with everything that decides it. Same form for pages and posts. */
export function SeoForm({ value, onChange, path, siteUrl, naming, fallbackTitle }: Props) {
  const set = <K extends keyof Seo>(key: K, v: Seo[K]) => onChange({ ...value, [key]: v });
  const host = siteUrl.replace(/^https?:\/\//, '');
  const shown = fullTitle(value.title || fallbackTitle, naming);
  return (
    <div className="stack">
      <div className="google" role="group" aria-label="How it looks in Google">
        <div className="site"><img src="/admin/mark.svg" alt="" /><div className="grow">SparkBeta Tech<small className="cut">{[host, ...path.split('/').filter(Boolean)].join(' › ')}</small></div></div>
        <div className="g-title">{cutAt(shown, 64)}</div>
        <div className="g-text">{cutAt(value.description || 'Google will pick some text from the page. Write a description to choose it yourself.', 160)}</div>
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <Field label="Google title" count={shown.length} max={TITLE.max} help={`The blue line in Google and the name on the browser tab. Put the main topic first. 50 to 60 letters is best. "${naming.brand}" is added at the end when you leave it out, and is counted too.`}>
          {(id) => <input id={id} className="input" value={value.title} placeholder={fallbackTitle} onChange={(e) => set('title', e.target.value)} />}
        </Field>
        <Meter length={shown.length} rule={TITLE} />
      </div>
      <div className="stack" style={{ gap: 6 }}>
        <TextArea label="Google description" help="The two grey lines under the title. Say what the visitor gets. 120 to 155 letters is best." max={DESCRIPTION.max} value={value.description} onChange={(v) => set('description', v)} />
        <Meter length={value.description.length} rule={DESCRIPTION} />
      </div>
      <Field label="Share picture" help="Shown when someone shares this page on WhatsApp or LinkedIn. Leave it empty and one is made from the title.">{(id) => <ImageInput id={id} value={value.image ?? ''} onChange={(v) => set('image', v)} />}</Field>
      <Switch label="Hide from Google" help="The page still works for people who have the link, but Google will not show it." checked={!!value.noindex} onChange={(v) => set('noindex', v)} />
      <TextInput label="Target search" help="What people would type in Google to find this page. Only a note for your team. Visitors never see it." value={value.keyword ?? ''} onChange={(v) => set('keyword', v)} />
      <Field label="Main copy of this page (rarely needed)" help="Only when the same text is also on another page. Choose that other page here, so Google knows which one to show.">{(id) => <AddressInput id={id} value={value.canonical ?? ''} onChange={(v) => set('canonical', v)} />}</Field>
    </div>
  );
}

function Meter({ length, rule }: { length: number; rule: { min: number; max: number } }) {
  const { state, text } = lengthNote(length, rule);
  return (
    <div className="row">
      <div className={`meter grow ${state}`}><i style={{ width: `${Math.min(100, (length / rule.max) * 100)}%` }} /></div>
      <span className="small muted">{text}</span>
    </div>
  );
}
