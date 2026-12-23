'use client';
import { useEffect } from 'react';

// Justified text gets wide holes between words when a line holds few words. For each description this
// tries a few slightly narrower widths and keeps the one where the spaces look most even.
const WIDE = 1.9; // spaces up to this many times the normal width look fine
const pen = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');

/** The widest space in the text, compared with a normal space. */
function widestSpace(el: HTMLElement) {
  const size = el.getBoundingClientRect().width / (el.offsetWidth || 1);
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
  let worst = 1;
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    pen!.font = getComputedStyle(n.parentElement!).font;
    const normal = pen!.measureText(' ').width * size;
    for (let i = n.data.indexOf(' '); i >= 0; i = n.data.indexOf(' ', i + 1)) {
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      worst = Math.max(worst, (range.getClientRects()[0]?.width ?? 0) / normal);
    }
  }
  return worst;
}

export function tidy(el: HTMLElement) {
  const box = el.classList.contains('help-pop'), middle = getComputedStyle(el).textAlignLast === 'center';
  // A box of its own gets narrower. Other texts get more room at the side: at both sides when they are centred.
  const set = (less: number) => {
    if (box) { el.style.maxWidth = less ? `${full - less}px` : ''; return; }
    el.style.paddingRight = less ? `${pad + (middle ? less / 2 : less)}px` : '';
    if (middle) el.style.paddingLeft = el.style.paddingRight;
  };
  let full = 0, pad = 0;
  set(0);
  full = el.offsetWidth;
  pad = parseFloat(getComputedStyle(el).paddingRight) || 0;
  if (!full) return;
  let best = { less: 0, space: widestSpace(el) };
  for (let less = 6; best.space > WIDE && less <= full * 0.3; less += 6) {
    set(less);
    const space = widestSpace(el);
    if (space < best.space) best = { less, space };
  }
  set(best.less);
}

/** Keeps every description on the screen tidy, also after new content or another window size. */
export function useTidy() {
  useEffect(() => {
    const done = new WeakMap<Element, string>();
    let frame = 0;
    const run = () => {
      frame = 0;
      for (const el of document.querySelectorAll<HTMLElement>('.body p, .window p, .body details li')) {
        if (el.closest('[contenteditable], .google, .sr') || getComputedStyle(el).textAlign !== 'justify') continue;
        const now = `${el.parentElement!.clientWidth} ${el.textContent}`;
        if (done.get(el) === now) continue;
        done.set(el, now);
        tidy(el);
      }
    };
    const soon = () => { frame ||= requestAnimationFrame(run); };
    const watch = new MutationObserver(soon);
    watch.observe(document.body, { childList: true, characterData: true, subtree: true });
    window.addEventListener('resize', soon);
    document.fonts.ready.then(soon);
    soon();
    return () => { watch.disconnect(); window.removeEventListener('resize', soon); cancelAnimationFrame(frame); };
  }, []);
}
