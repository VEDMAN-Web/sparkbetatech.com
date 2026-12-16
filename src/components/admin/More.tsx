'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon';

/** The three-dots button with the actions that are used less often. */
export function More({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);
  return (
    <div className="drop" ref={ref}>
      <button type="button" className="icon-btn lg" aria-label="More actions" title="More actions" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" /></button>
      {open && <div className="drop-list" onClick={() => setOpen(false)}>{children}</div>}
    </div>
  );
}
