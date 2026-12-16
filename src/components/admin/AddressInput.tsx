'use client';
import { useState } from 'react';
import { useSiteLinks } from './links';

/** Choose a page of the site, or write another address. */
export function AddressInput({ id, value, onChange, onlyPages = false }: { id?: string; value: string; onChange: (v: string) => void; onlyPages?: boolean }) {
  const { pages, posts } = useSiteLinks();
  const known = [...pages, ...posts].some((p) => p.path === value);
  const [other, setOther] = useState(false);
  const custom = other || (!!value && !known);
  return (
    <div className="stack" style={{ gap: 8 }}>
      <select id={id} className="input" value={custom ? 'other' : value} onChange={(e) => {
        const v = e.target.value;
        setOther(v === 'other');
        onChange(v === 'other' ? '' : v);
      }}>
        <option value="">No link</option>
        <optgroup label="Pages">{pages.map((p) => <option key={p.path} value={p.path}>{p.name}</option>)}</optgroup>
        {!onlyPages && <optgroup label="Blog posts">{posts.map((p) => <option key={p.path} value={p.path}>{p.name}</option>)}</optgroup>}
        {(!onlyPages || custom) && <option value="other">Another address…</option>}
      </select>
      {custom && <input className="input" aria-label="Address" placeholder="https://example.com or #contact" value={value} onChange={(e) => { setOther(true); onChange(e.target.value); }} />}
    </div>
  );
}
