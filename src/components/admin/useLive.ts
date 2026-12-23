'use client';
import { useEffect, useRef } from 'react';

/** Runs `refresh` every 30 seconds while the page is on screen, and at once when the person comes back to it. */
export function useLive(refresh: () => void) {
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; });
  useEffect(() => {
    const go = () => { if (document.visibilityState === 'visible') latest.current(); };
    const timer = setInterval(go, 30_000);
    document.addEventListener('visibilitychange', go);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', go); };
  }, []);
}
