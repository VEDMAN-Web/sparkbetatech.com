'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { tidy } from './tidy';

// Shown above everything else, also above an open window.
const show = (el: HTMLElement | null) => { if (el) { el.showPopover(); tidy(el); } };

/** The small round (i) that opens a plain explanation. */
export function Help({ text }: { text?: string }) {
  const [at, setAt] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!at) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e.type === 'click' && button.current?.contains(e.target as Node)) return;
      if (e instanceof KeyboardEvent) e.preventDefault();
      setAt(null);
    };
    for (const type of ['click', 'keydown', 'scroll'] as const) document.addEventListener(type, close, true);
    return () => { for (const type of ['click', 'keydown', 'scroll'] as const) document.removeEventListener(type, close, true); };
  }, [at]);

  if (!text) return null;
  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (at) return setAt(null);
    const r = button.current!.getBoundingClientRect();
    const zoom = button.current!.offsetWidth ? r.width / button.current!.offsetWidth : 1; // the panel is drawn at 80% on desktop
    const left = Math.max(12, Math.min(r.left / zoom - 12, window.innerWidth / zoom - 352));
    setAt(r.bottom > window.innerHeight - 140 ? { left, bottom: (window.innerHeight - r.top) / zoom + 10 } : { left, top: r.bottom / zoom + 10 });
  };
  return (
    <>
      <button ref={button} type="button" className="help" aria-label="What is this?" aria-expanded={!!at} aria-describedby={at ? id : undefined} onClick={toggle}>i</button>
      {at && <span ref={show} popover="manual" role="tooltip" id={id} className="help-pop" style={at}>{text}</span>}
    </>
  );
}
