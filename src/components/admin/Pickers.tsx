'use client';
import { useState } from 'react';
import { TONES } from '@/cms/fields';
import { ICON_KEYS } from '@/cms/icons';
import { Icon } from './Icon';

export function TonePicker({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="tones" role="radiogroup" aria-label={label}>
      {TONES.map((t) => (
        <button key={t.value} type="button" role="radio" aria-checked={value === t.value} aria-label={t.label} title={t.label} className="tone" style={{ background: t.bg, color: t.ink }} onClick={() => onChange(t.value)}>
          {value === t.value && <Icon name="check" size={18} />}
        </button>
      ))}
    </div>
  );
}

export function IconPicker({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row">
        <span className="picked">{value && <Icon name={value} size={22} />}</span>
        <button id={id} type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : value ? 'Change icon' : 'Choose an icon'}</button>
      </div>
      {open && (
        <div className="icons" role="radiogroup" aria-label="Icons">
          <button type="button" role="radio" aria-checked={!value} onClick={() => { onChange(''); setOpen(false); }}>None</button>
          {ICON_KEYS.map((key) => <button key={key} type="button" role="radio" aria-checked={value === key} aria-label={key} onClick={() => { onChange(key); setOpen(false); }}><Icon name={key} size={22} /></button>)}
        </div>
      )}
    </div>
  );
}
