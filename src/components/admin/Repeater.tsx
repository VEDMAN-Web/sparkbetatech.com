'use client';
import { useState } from 'react';
import type { Field } from '@/cms/fields';
import { blankFor } from '@/cms/sections';
import { Fields, type Values } from './Fields';
import { Icon } from './Icon';
import { Label } from './Inputs';
import { moved, Sortable, useRowKeys } from './Sortable';

const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Short lines of text, one box for each. */
export function LinesField({ label, help, itemLabel, value, onChange }: { label: string; help?: string; itemLabel: string; value: string[]; onChange: (v: string[]) => void }) {
  const rows = useRowKeys(value.length);
  return (
    <div className="field">
      <Label label={label} help={help} />
      <div className="items">
        <Sortable ids={rows.keys} names={value} onMove={(a, b) => { rows.move(a, b); onChange(moved(value, a, b)); }}>
          {(_, { index, grip, arrows }) => (
            <div className="line">
              {grip}
              <textarea className="input" rows={1} aria-label={`${itemLabel} ${index + 1}`} value={value[index]} onChange={(e) => onChange(value.map((x, i) => (i === index ? e.target.value.replace(/\n/g, ' ') : x)))} />
              {arrows}
              <button type="button" className="icon-btn danger" aria-label={`Remove ${small(itemLabel)} ${index + 1}`} title="Remove" onClick={() => { rows.remove(index); onChange(value.filter((_x, i) => i !== index)); }}><Icon name="close" size={18} /></button>
            </div>
          )}
        </Sortable>
        <AddButton label={itemLabel} onClick={() => onChange([...value, ''])} />
      </div>
    </div>
  );
}

const titleOf = (item: Values, f: Extract<Field, { kind: 'list' }>) => String(item[f.titleKey ?? 'title'] || '') || f.itemLabel;

/** A list of small forms, such as questions with answers. Each one opens when you click it. */
export function ListField({ f, value, onChange }: { f: Extract<Field, { kind: 'list' }>; value: Values[]; onChange: (v: Values[]) => void }) {
  const rows = useRowKeys(value.length);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="field">
      <Label label={f.label} help={f.help} />
      <div className="items">
        <Sortable ids={rows.keys} names={value.map((v) => titleOf(v, f))} onMove={(a, b) => { rows.move(a, b); onChange(moved(value, a, b)); }}>
          {(key, { index, grip, arrows }) => (
            <div className="item">
              <div className="item-head">
                {grip}
                <button type="button" className="item-open" aria-expanded={open === key} onClick={() => setOpen(open === key ? null : key)}><span className="item-name cut" style={{ maxWidth: '100%' }}>{titleOf(value[index], f)}</span></button>
                {arrows}
                <button type="button" className="icon-btn danger" aria-label={`Remove ${titleOf(value[index], f)}`} title="Remove" onClick={() => { rows.remove(index); onChange(value.filter((_, i) => i !== index)); }}><Icon name="close" size={18} /></button>
              </div>
              {open === key && <div className="item-body"><Fields fields={f.fields} value={value[index]} onChange={(next) => onChange(value.map((x, i) => (i === index ? next : x)))} /></div>}
            </div>
          )}
        </Sortable>
        {(!f.max || value.length < f.max) && <AddButton label={f.itemLabel} onClick={() => { onChange([...value, blankFor(f.fields)]); setTimeout(() => setOpen(rows.keys.at(-1) ?? null)); }} />}
      </div>
    </div>
  );
}

const AddButton = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={onClick}><Icon name="plus" size={16} />Add {small(label)}</button>
);
