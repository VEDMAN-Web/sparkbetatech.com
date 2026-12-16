'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

/** A window on top of the screen. Escape and a click outside close it. */
export function Dialog({ title, onClose, children, foot, wide }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className={wide ? 'window wide' : 'window'} aria-label={title}
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="window-head">
        <h2>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="window-body">{children}</div>
      {foot && <div className="window-foot">{foot}</div>}
    </dialog>
  );
}
