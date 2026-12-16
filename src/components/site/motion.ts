// Everything that moves or reacts on the public site. Plain DOM code, started once after load.
// Pictures animate with CSS only; this file pauses them when they are off screen.

const $$ = <T extends HTMLElement = HTMLElement>(q: string, root: ParentNode = document) => [...root.querySelectorAll<T>(q)];
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const canHover = matchMedia('(hover:hover)');

/** True when nobody is reading, pointing at or using this block. */
const idle = (e: HTMLElement) => !document.hidden && !e.classList.contains('off') && !calm.matches && !(canHover.matches && e.matches(':hover')) && !e.querySelector(':focus-visible') && !e.matches(':focus-visible');
const every = (e: HTMLElement, ms: number, run: () => void) => setInterval(() => { if (idle(e)) run(); }, ms);

export function pauseOffScreen() {
  const seen = new IntersectionObserver((list) => list.forEach((n) => n.target.classList.toggle('off', !n.isIntersecting)));
  $$('[data-m]').forEach((n) => seen.observe(n));
}

/** Tabs and charts: one panel is on, buttons choose it, and it moves on by itself until someone chooses. */
function switcher(box: HTMLElement, panels: HTMLElement[], buttons: HTMLElement[], ms: number, stopAfterUse: boolean, changed?: (b: HTMLElement) => void) {
  if (!buttons.length) return;
  let at = 0, used = 0;
  const show = (i: number) => {
    at = i;
    panels.forEach((p, n) => p.classList.toggle('on', n === i));
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    changed?.(buttons[i]);
  };
  buttons.forEach((b, i) => b.addEventListener('click', () => { used = Date.now(); show(i); }));
  every(box, ms, () => { if (!used || (!stopAfterUse && Date.now() - used > ms)) show((at + 1) % buttons.length); });
}

export function tabs() {
  $$('[data-tour]').forEach((box) => {
    const bar = box.querySelector<HTMLElement>('.tb')!;
    const pill = (b: HTMLElement) => { if (!b.offsetWidth) return; bar.style.setProperty('--px', `${b.offsetLeft}px`); bar.style.setProperty('--pw', `${b.offsetWidth}px`); bar.classList.add('on'); };
    new ResizeObserver(() => pill(bar.querySelector<HTMLElement>('[aria-pressed=true]')!)).observe(bar);
    switcher(box, $$('.pn', box), $$('button', bar), 8000, true, pill);
  });
  $$('[data-spin]').forEach((box) => switcher(box, $$('.cp', box), $$('.dts button', box), 4200, false));
}

/** Projects: moves every 2.8 seconds, can be swiped or dragged, and never reaches an end. */
export function rails() {
  $$('[data-railbox]').forEach((box) => {
    const r = box.querySelector<HTMLElement>('.rail')!;
    const items = [...r.children] as HTMLElement[], n = items.length;
    if (n < 2) return;
    const sets = Math.max(3, Math.ceil(6 / n) + 2);
    const copies = document.createDocumentFragment();
    for (let s = 1; s < sets; s++) for (const it of items) { const c = it.cloneNode(true) as HTMLElement; c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; copies.append(c); }
    r.append(copies);
    const step = () => (r.children[1] as HTMLElement).offsetLeft - (r.children[0] as HTMLElement).offsetLeft;
    r.scrollTo({ left: step() * n, behavior: 'instant' });
    const go = (dir: number) => {
      const c = step(), all = n * c;
      let x = Math.round(r.scrollLeft / c) * c;
      if (x >= 2 * all) x -= all;
      if (x < all) x += all;
      if (Math.abs(x - r.scrollLeft) > all / 2) r.scrollTo({ left: x, behavior: 'instant' });
      r.scrollTo({ left: x + dir * c, behavior: 'smooth' });
    };
    let touched = 0, drag: { x: number; from: number } | null = null, moved = false;
    r.addEventListener('touchstart', () => { touched = Date.now(); }, { passive: true });
    every(r, 2800, () => { if (!drag && Date.now() - touched > 6000) go(1); });
    $$('.ar', box).forEach((b, i) => b.addEventListener('click', () => go(i ? 1 : -1)));
    r.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { drag = { x: e.clientX, from: r.scrollLeft }; moved = false; } });
    r.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const k = (e.clientX - drag.x) / (r.getBoundingClientRect().width / r.offsetWidth || 1); // the page is drawn at 80% on desktop
      if (Math.abs(k) > 6) { moved = true; r.style.scrollSnapType = 'none'; r.scrollLeft = drag.from - k; }
    });
    const drop = () => {
      if (!drag) return;
      const c = step(), went = r.scrollLeft - drag.from, at = r.scrollLeft / c;
      drag = null;
      if (!moved) return;
      r.scrollTo({ left: (went > 60 ? Math.ceil(at) : went < -60 ? Math.floor(at) : Math.round(at)) * c, behavior: 'smooth' });
      setTimeout(() => { r.style.scrollSnapType = ''; moved = false; }, 450);
    };
    r.addEventListener('pointerup', drop);
    r.addEventListener('pointerleave', drop);
    r.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  });
}

/** The phone menu closes after a tap on a link, a tap outside, or Escape. */
export function menu() {
  const m = document.querySelector<HTMLDetailsElement>('.mn');
  if (!m) return;
  document.addEventListener('click', (e) => { if (m.open && (!m.contains(e.target as Node) || (e.target as Element).closest('.mn a'))) m.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') m.open = false; });
}

export function forms() {
  $$<HTMLFormElement>('form[data-lead],form[data-apply]').forEach((f) => {
    const started = Date.now(), say = f.querySelector<HTMLElement>('.say')!, button = f.querySelector('button')!, hiring = f.matches('[data-apply]');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = new FormData(f), cv = data.get('cv');
      if (cv instanceof File && cv.size > 5 * 1024 * 1024) { say.textContent = 'Your CV is larger than 5 MB. Please choose a smaller file.'; return; }
      button.disabled = true;
      say.textContent = hiring ? 'Sending your CV…' : 'Sending…';
      data.set('took', String(Date.now() - started));
      const utm = Object.fromEntries([...new URLSearchParams(location.search)].filter(([k]) => /^(utm_|gclid$|fbclid$)/.test(k)));
      const json = () => JSON.stringify({ ...Object.fromEntries(data), page: location.pathname, referrer: document.referrer, utm });
      try {
        const res = await fetch(hiring ? '/api/apply' : '/api/lead', { method: 'POST', headers: { Accept: 'application/json', ...(hiring ? {} : { 'Content-Type': 'application/json' }) }, body: hiring ? data : json() });
        const out = await res.json();
        say.textContent = out.message;
        if (res.ok) { f.reset(); if (!hiring) dispatchEvent(new CustomEvent('lead')); }
      } catch {
        say.textContent = hiring ? 'That did not go through. Please try again, or send your CV by email.' : 'That did not go through. Please try again, or call us.';
      }
      button.disabled = false;
    });
  });
}

/** Tells our own server that a page was opened. No cookie, nothing is stored on the visitor's device. */
export function countVisit() {
  const opened = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming & { responseStatus?: number } | undefined;
  if (navigator.webdriver || opened?.responseStatus === 404 || location.search.includes('preview=')) return;
  const body = JSON.stringify({ path: location.pathname, from: document.referrer, utm: new URLSearchParams(location.search).get('utm_source') ?? '' });
  navigator.sendBeacon('/api/visit', new Blob([body], { type: 'application/json' }));
}
