'use client';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Help } from './Help';

/** Name of a field with its (i) and, for text with an ideal length, a counter. */
export function Label({ label, help, count, max, htmlFor }: { label: string; help?: string; count?: number; max?: number; htmlFor?: string }) {
  return (
    <div className="label">
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
      <Help text={help} />
      {max !== undefined && <span className={count! > max ? 'count over' : 'count'} title="Letters used, and the most that looks good">{count} / {max}</span>}
    </div>
  );
}

export function Field({ label, help, count, max, children }: { label: string; help?: string; count?: number; max?: number; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="field"><Label label={label} help={help} count={count} max={max} htmlFor={id} />{children(id)}</div>;
}

/** For parts with more than one button, such as a picture or an icon. */
export function Group({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return <div className="field" role="group" aria-label={label}><Label label={label} help={help} />{children}</div>;
}

export function TextInput({ label, help, max, value, onChange, ...rest }: { label: string; help?: string; max?: number; value: string; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'max'>) {
  return <Field label={label} help={help} count={value.length} max={max}>{(id) => <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />}</Field>;
}

export function TextArea({ label, help, max, value, onChange, rows = 3 }: { label: string; help?: string; max?: number; value: string; onChange: (v: string) => void; rows?: number }) {
  return <Field label={label} help={help} count={value.length} max={max}>{(id) => <textarea id={id} className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />}</Field>;
}

export function Select({ label, help, value, onChange, options }: { label: string; help?: string; value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[] }) {
  return (
    <Field label={label} help={help}>{(id) => (
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )}</Field>
  );
}

export function Switch({ label, help, checked, onChange }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="row">
      <label className="switch"><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /><i />{label}</label>
      <Help text={help} />
    </div>
  );
}
