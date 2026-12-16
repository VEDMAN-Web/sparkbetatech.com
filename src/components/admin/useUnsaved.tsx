'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFeedback } from './Feedback';

/** Asks before someone leaves a screen with changes that are not saved. */
export function useUnsaved(dirty: boolean) {
  const { ask } = useFeedback();
  const router = useRouter();
  const on = useRef(dirty);
  const held = useRef(false);
  on.current = dirty;

  useEffect(() => {
    if (!dirty) return;
    const sure = () => ask('Leave without saving?', <p>Your last changes are not saved. If you leave now, they are lost.</p>, [{ label: 'Leave without saving', value: true, kind: 'danger' as const }]);
    const unload = (e: BeforeUnloadEvent) => { if (on.current) e.preventDefault(); };
    const click = async (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!on.current || !a || a.target || a.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey || a.origin !== location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      if (await sure()) { on.current = false; router.push(a.pathname + a.search); }
    };
    // One extra step in the browser history, so the Back button can be answered with the question first.
    const hold = () => { history.pushState(null, '', location.href); held.current = true; };
    const back = async () => {
      held.current = false;
      if (!on.current) return;
      if (await sure()) { on.current = false; history.back(); } else hold();
    };
    if (!held.current) hold();
    const discard = () => { on.current = false; };
    window.addEventListener('beforeunload', unload);
    window.addEventListener('discard-changes', discard);
    window.addEventListener('popstate', back);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      window.removeEventListener('discard-changes', discard);
      window.removeEventListener('popstate', back);
      document.removeEventListener('click', click, true);
    };
  }, [dirty, ask, router]);
}
