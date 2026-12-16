'use client';
import dynamic from 'next/dynamic';
import type { Field as FieldDef, Link } from '@/cms/fields';
import { isAddressKey } from '@/lib/admin/address';
import { AddressInput } from './AddressInput';
import { ImageInput } from './ImageInput';
import { Field, Group, Label, Select, Switch, TextArea, TextInput } from './Inputs';
import { IconPicker, TonePicker } from './Pickers';
import { LinesField, ListField } from './Repeater';

// The text editor is heavy, so it is loaded only when a form needs it.
const RichText = dynamic(() => import('./RichText').then((m) => m.RichText), { ssr: false, loading: () => <div className="rich" style={{ minHeight: 280 }} /> });

export type Values = Record<string, any>;
type Change = (key: string, value: unknown) => void;

/** Draws a form from the field registry. Used for sections, shared lists and settings. */
export function Fields({ fields, value, onChange }: { fields: FieldDef[]; value: Values; onChange: (next: Values) => void }) {
  const change: Change = (key, v) => onChange({ ...value, [key]: v });
  return <div className="stack">{fields.map((f) => <One key={f.key} f={f} v={value[f.key]} change={change} />)}</div>;
}

function One({ f, v, change }: { f: FieldDef; v: any; change: Change }) {
  const set = (next: unknown) => change(f.key, next);
  const common = { label: f.label, help: f.help };
  switch (f.kind) {
    case 'text':
      if (f.key === 'url' || f.key === 'mapUrl') return <TextInput {...common} placeholder="https://" value={v ?? ''} onChange={set} />;
      if (isAddressKey(f.key)) return <Field {...common}>{(id) => <AddressInput id={id} value={v ?? ''} onChange={set} />}</Field>;
      if (f.key === 'colour') return <ColourField {...common} value={v ?? ''} onChange={set} />;
      return <TextInput {...common} max={f.max} value={v ?? ''} onChange={set} />;
    case 'textarea': return <TextArea {...common} max={f.max} value={v ?? ''} onChange={set} />;
    case 'html': return <Group {...common}><RichText value={v ?? ''} onChange={set} /></Group>;
    case 'number': return <Field {...common}>{(id) => <input id={id} className="input" type="number" step="any" min={f.min} max={f.max} value={v ?? ''} onChange={(e) => set(e.target.value === '' ? '' : Number(e.target.value))} />}</Field>;
    case 'date': return <Field {...common}>{(id) => <input id={id} className="input" type="date" value={v ?? ''} onChange={(e) => set(e.target.value)} />}</Field>;
    case 'toggle': return <Switch {...common} checked={!!v} onChange={set} />;
    case 'select': return <Select {...common} value={v ?? f.options[0].value} onChange={set} options={f.options} />;
    case 'tone': return <Group {...common}><TonePicker label={f.label} value={v ?? 0} onChange={set} /></Group>;
    case 'icon': return <Group {...common}><IconPicker value={v ?? ''} onChange={set} /></Group>;
    case 'image': return <Group {...common}><ImageInput value={v ?? ''} onChange={(src) => set(src)} /></Group>;
    case 'link': return <LinkField {...common} value={v ?? { label: '', href: '' }} onChange={set} />;
    case 'lines': return <LinesField {...common} itemLabel={f.itemLabel} value={v ?? []} onChange={set} />;
    case 'list': return <ListField f={f} value={v ?? []} onChange={set} />;
  }
}

function LinkField({ label, help, value, onChange }: { label: string; help?: string; value: Link; onChange: (v: Link) => void }) {
  return (
    <div className="field">
      <Label label={label} help={help ?? 'Write the words on the button, then choose where it goes. Leave the words empty to hide the button.'} />
      <div className="group">
        <TextInput label="Words on the button" value={value.label ?? ''} onChange={(v) => onChange({ ...value, label: v })} />
        <Field label="Where it goes">{(id) => <AddressInput id={id} value={value.href ?? ''} onChange={(href) => onChange({ ...value, href })} />}</Field>
      </div>
    </div>
  );
}

function ColourField({ label, help, value, onChange }: { label: string; help?: string; value: string; onChange: (v: string) => void }) {
  const full = value.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3'); // #111 is short for #111111
  return (
    <Field label={label} help={help}>{(id) => (
      <div className="row">
        <input type="color" className="picked" style={{ padding: 4 }} aria-label="Pick a colour" value={/^#[0-9a-f]{6}$/i.test(full) ? full : '#000000'} onChange={(e) => onChange(e.target.value)} />
        <input id={id} className="input" value={value} placeholder="#61DAFB" onChange={(e) => onChange(e.target.value)} />
      </div>
    )}</Field>
  );
}
