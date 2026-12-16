'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CallError } from './api';
import { Dialog } from './Dialog';
import { formatTime } from '@/lib/admin/format';

type Toast = { id: number; text: string; bad?: boolean; action?: { label: string; run: () => void } };
type Choice<T> = { label: string; value: T; kind?: 'main' | 'danger' };
type Question = { title: string; text: ReactNode; choices: Choice<any>[]; done: (v: any) => void };
type Feedback = {
  say: (text: string, action?: Toast['action']) => void;
  fail: (err: unknown) => void;
  ask: <T>(title: string, text: ReactNode, choices: Choice<T>[]) => Promise<T | null>;
};

const Context = createContext<Feedback | null>(null);
export const useFeedback = () => useContext(Context)!;

/** Short messages at the bottom of the screen, and questions that need an answer. */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const next = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  // Opened again for each message, so it also stands above a window that opened in between.
  useEffect(() => {
    box.current?.hidePopover();
    if (toasts.length) box.current?.showPopover();
  }, [toasts]);

  const push = useCallback((t: Omit<Toast, 'id'>) => {
    const id = next.current++;
    setToasts((all) => [...all.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), t.action ? 10000 : t.bad ? 8000 : 4000);
  }, []);

  const feedback = useMemo<Feedback>(() => ({
    say: (text, action) => push({ text, action }),
    fail: (err) => {
      if (err instanceof CallError && err.status === 401) push({ text: 'You were logged out. Log in again in a new tab, then try once more.', bad: true, action: { label: 'Log in', run: () => window.open('/admin/login', '_blank') } });
      else push({ text: err instanceof Error ? err.message : 'Something went wrong.', bad: true });
    },
    ask: (title, text, choices) => new Promise((done) => setQuestion({ title, text, choices, done }))
  }), [push]);

  const answer = (v: unknown) => { question!.done(v); setQuestion(null); };
  return (
    <Context value={feedback}>
      {children}
      <div ref={box} popover="manual" className="toasts" role="status">
        {toasts.map((t) => (
          <div key={t.id} className={t.bad ? 'toast bad' : 'toast'}>
            {t.text}
            {t.action && <button type="button" onClick={() => { t.action!.run(); setToasts((all) => all.filter((x) => x.id !== t.id)); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
      {question && (
        <Dialog title={question.title} onClose={() => answer(null)} foot={<>
          <button type="button" className="btn" onClick={() => answer(null)}>Cancel</button>
          {question.choices.map((c) => <button key={c.label} type="button" className={`btn ${c.kind ?? ''}`} onClick={() => answer(c.value)}>{c.label}</button>)}
        </>}>{question.text}</Dialog>
      )}
    </Context>
  );
}

/** Saves, and when someone else changed the same thing in the meantime lets the person choose. */
export function useSafeSave() {
  const { ask, fail } = useFeedback();
  return useCallback(async <T,>(save: (force: boolean) => Promise<T>): Promise<T | null> => {
    try {
      return await save(false);
    } catch (err) {
      if (!(err instanceof CallError && err.status === 409 && err.body.by)) { fail(err); return null; }
      const choice = await ask('Someone else changed this', <p>{err.body.by} saved changes on {formatTime(err.body.at)}, while you had this open. Which version should stay?</p>, [
        { label: 'Load their version', value: 'theirs' as const }, { label: 'Keep my version', value: 'mine' as const, kind: 'main' as const }
      ]);
      if (choice === 'theirs') { window.dispatchEvent(new Event('discard-changes')); location.reload(); }
      if (choice === 'mine') return save(true).catch((e) => { fail(e); return null; });
      return null;
    }
  }, [ask, fail]);
}
