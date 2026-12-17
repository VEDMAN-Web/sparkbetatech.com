// Entrances while scrolling. Every kind of element has its own movement, all in CSS (end of
// site.css). This file only decides when. Elements already on the screen are left alone, and
// when a movement is over nothing of it stays behind, so it costs nothing afterwards.

const calm = matchMedia('(prefers-reduced-motion:reduce)');

// What moves, how, and the pause between neighbours in milliseconds
const PLAN: [string, string, number][] = [
  ['.hd .lead,.gt9>.lead,.rs .lead,.vd .lead', 'up', 0],
  ['.sv>li,.g3>*,.al9>li,.it9>li,.fq9 details', 'card', 90],
  ['.in7>div', 'pop', 80],
  ['.nx9>a,.jb>li,.ctc>*', 'left', 70],
  ['.hwv>li', 'up', 130], ['.hwl', 'line', 0], ['.hwv .n', 'spring', 130],
  ['.rs ol>li', 'left', 110], ['.rs>.gr,.two9:not(.r)>:last-child,.apl>.fc,.ct .fc', 'right', 0], ['.two9.r>:first-child', 'left', 0],
  ['.do7>li', 'up', 70], ['.do7 .tk7', 'spring', 70],
  ['.wk9>li>:first-child', 'wipe', 0], ['.wk9>li>:last-child', 'up', 0],
  ['.ab9>p:first-child img,.ar9', 'wipe', 90],
  ['.rail', 'right', 0], ['.tl9>li,.tgs>span', 'spring', 35],
  ['.tb,.mq,.bt2,.pnl9,.rv9,.hd .arw', 'up', 0],
  ['.foot .fg>div', 'up', 80]
];
const WORDS = '.hd .h2,.rs .h2,.vd .h2,.gt9>.h2,.fq9>.h2,.apl .h2,.ct .h2';

export function reveal() {
  if (calm.matches) return;
  const tall = innerHeight, found = new Map<HTMLElement, [string, number]>();
  for (const [where, kind, gap] of PLAN) {
    document.querySelectorAll<HTMLElement>(where).forEach((e) => {
      if (!found.has(e) && !e.closest('.hero,.h9,.pn:not(.on),[aria-hidden=true]:not(.hwl)')) found.set(e, [kind, gap]);
    });
  }
  const heads = [...document.querySelectorAll<HTMLElement>(WORDS)].filter((e) => !e.childElementCount);
  const below = (e: Element) => e.getBoundingClientRect().top > tall * 0.96; // read everything first, then write
  const list = [...found].filter(([e]) => below(e)), words = heads.filter(below);

  const finish = (e: HTMLElement, last: Element) => {
    const done = (a: AnimationEvent) => {
      if (a.target !== last) return;
      e.removeEventListener('animationend', done);
      e.classList.remove('go-in', 'wds', ...[...e.classList].filter((c) => c.startsWith('mv-')));
      e.style.removeProperty('--w');
      if (last !== e) e.textContent = e.textContent; // the heading is plain text again
    };
    e.addEventListener('animationend', done);
  };
  const seen = new IntersectionObserver((hits) => {
    // Those that appear together follow one another, so every new row starts at once.
    const rows = new Map<Element, Element[]>();
    for (const { isIntersecting, target } of hits) {
      if (!isIntersecting) continue;
      seen.unobserve(target);
      const e = target as HTMLElement, [kind, gap] = found.get(e) ?? ['', 0];
      if (kind) {
        const item = (kind === 'spring' && !e.matches('li,.tgs>span') && e.closest('li')) || e;
        const row = rows.get(item.parentElement!) ?? [];
        if (!row.includes(item)) row.push(item);
        rows.set(item.parentElement!, row);
        e.style.setProperty('--w', `${gap * Math.min(row.indexOf(item), 6) + (item === e ? 0 : 160)}ms`);
      }
      finish(e, kind ? e : e.lastElementChild!);
      e.classList.add('go-in');
    }
  }, { rootMargin: '0px 0px -7% 0px' });

  list.forEach(([e, [kind]]) => { e.classList.add(`mv-${kind}`); seen.observe(e); });
  words.forEach((e) => {
    const parts = e.textContent!.trim().split(/\s+/);
    e.replaceChildren(...parts.flatMap((w, i) => { const s = document.createElement('span'); s.textContent = w; s.style.setProperty('--w', `${i * 55}ms`); return i ? [' ', s] : [s]; }));
    e.classList.add('wds');
    seen.observe(e);
  });
}

/** Numbers at the top of the homepage count up once. "24/7" and other texts stay as they are. */
export function countUp(wait: number) {
  if (calm.matches) return;
  document.querySelectorAll<HTMLElement>('.sts b').forEach((b, i) => {
    const m = /^(\d{1,6})(\D{0,3})$/.exec(b.textContent!.trim());
    if (!m) return;
    const end = Number(m[1]), full = b.textContent!, start = performance.now() + wait + i * 120;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1300));
      b.textContent = t === 1 ? full : `${Math.round(end * (1 - (1 - t) ** 4))}${m[2]}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
