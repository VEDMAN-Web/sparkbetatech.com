'use client';
import { useEffect, useRef, useState } from 'react';
import { call } from './api';
import { Help } from './Help';
import { Icon } from './Icon';

const WIDTH = { desktop: 1280, phone: 390 };

/** The real website page with the changes that are not saved yet. */
export function Preview({ kind, content, start }: { kind: 'pages' | 'posts'; content: unknown; start: keyof typeof WIDTH }) {
  const [size, setSize] = useState(start);
  const [src, setSrc] = useState('');
  const [problem, setProblem] = useState('');
  const [box, setBox] = useState({ w: 0, h: 0 });
  const view = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const token = useRef('');

  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    watch.observe(view.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    let old = false;
    const timer = setTimeout(async () => {
      try {
        const made = await call<{ token: string; path: string }>('POST', 'preview', { kind, content, token: token.current });
        if (old) return;
        token.current = made.token;
        setProblem('');
        const next = `${made.path}?preview=${made.token}`;
        // Reloading keeps the place on the page where the person was looking.
        if (frame.current?.getAttribute('src') === next) frame.current.contentWindow?.location.reload();
        else setSrc(next);
      } catch (err) { if (!old) setProblem((err as Error).message); }
    }, token.current ? 700 : 0);
    return () => { old = true; clearTimeout(timer); };
  }, [kind, content]);

  const width = WIDTH[size];
  const scale = Math.min(1, box.w / width || 1);
  return (
    <section className="panel preview" aria-label="Preview">
      <div className="panel-head">
        <h2>Preview <Help text="This is how the page will look with the changes you are making now. Visitors see them only after you press Publish." /></h2>
        <div className="tabs" role="group" aria-label="Screen size">
          {(['desktop', 'phone'] as const).map((s) => <button key={s} type="button" aria-selected={size === s} onClick={() => setSize(s)}><Icon name={s} size={16} />{s === 'desktop' ? 'Computer' : 'Phone'}</button>)}
        </div>
      </div>
      {problem && <p className="note bad" role="alert" style={{ borderRadius: 0 }}>{problem}</p>}
      <div className="preview-view" ref={view}>
        {src && <iframe ref={frame} title="Page preview" src={src} style={{ width, height: box.h / scale, transform: `scale(${scale}) translateX(-50%)` }} />}
      </div>
    </section>
  );
}
