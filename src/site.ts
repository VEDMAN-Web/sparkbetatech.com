// The only script on the public website. Built to public/site.js by scripts/site-js.mjs.
import { countVisit, forms, menu, pauseOffScreen, rails, tabs } from './components/site/motion';
import { countUp, reveal } from './components/site/reveal';
import { fitText } from './components/site/fit';

// The top of the page opens when its texts are set and its pictures are there (see layout.tsx).
const page = document.documentElement.classList;
const texts = new Promise<void>((ready) => { const p = document.querySelector<HTMLElement>('.p'); if (p) setTimeout(() => fitText(p, ready)); else ready(); });
const pictures = [...document.querySelectorAll<HTMLElement>('.th')].filter((e) => e.offsetParent).map((e) => {
  const img = new Image();
  img.src = getComputedStyle(e).backgroundImage.slice(5, -2);
  return img.decode().catch(() => {});
});
Promise.all([texts, ...pictures]).then(() => requestAnimationFrame(() => { page.remove('wait'); countUp(page.contains('first') ? 750 : 250); }));

// One small job after another, so a tap or a scroll while the page opens never has to wait.
for (const job of [countVisit, pauseOffScreen, reveal, menu, forms, tabs, rails]) setTimeout(job);
