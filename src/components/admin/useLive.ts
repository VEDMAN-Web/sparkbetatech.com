'use client';
import { useEffect, useRef } from 'react';

let updated = 0; // when numbers were last asked for by the page itself, not by a click

/** Runs `refresh` every 30 seconds, or as often as asked, while the page is on screen, and at once when the person comes back to it. */
export function useLive(refresh: () => void, every = 30_000) {
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; });
  useEffect(() => {
    const go = () => { if (document.visibilityState === 'visible') { updated = Date.now(); latest.current(); } };
    const timer = setInterval(go, every);
    document.addEventListener('visibilitychange', go);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', go); };
  }, [every]);
}

const number = (text: string | null) => (text && /^[+-]?₹?[\d,]+(\.\d+)?%?$/.test(text.trim()) ? Number(text.replace(/[₹,%]/g, '')) : NaN);

/** A number that changes by itself slides up in green when it grew and down in red when it fell. */
export function useMoves() {
  useEffect(() => {
    const clicked = () => { updated = 0; };
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const watch = new MutationObserver((changes) => {
      if (Date.now() - updated > 25_000) return;
      for (const { target, oldValue } of changes) {
        const by = number(target.nodeValue) - number(oldValue), el = target.parentElement;
        if (!by || !(el instanceof HTMLElement)) continue; // the same number, or not a number
        const color = el.matches('.badge') ? '#fff' : by > 0 ? '#15803d' : '#b91c1c'; // the badge in the menu is dark
        const from = still.matches ? { color } : { color, opacity: 0, transform: `translateY(${by > 0 ? 60 : -60}%)` };
        el.animate([from, { color, opacity: 1, transform: 'none', offset: .2 }, { color, offset: .7 }, {}], { duration: 2000, easing: 'ease-out' });
      }
    });
    watch.observe(document.body, { characterData: true, characterDataOldValue: true, subtree: true });
    addEventListener('pointerdown', clicked);
    return () => { watch.disconnect(); removeEventListener('pointerdown', clicked); };
  }, []);
}
