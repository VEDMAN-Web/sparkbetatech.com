// The only script on the public website. Built to public/site.js by scripts/site-js.mjs.
import { countVisit, forms, menu, pauseOffScreen, rails, tabs } from './components/site/motion';
import { countUp, reveal } from './components/site/reveal';
import { fitText } from './components/site/fit';

// One small job after another, so a tap or a scroll while the page opens never has to wait.
const fit = () => document.querySelectorAll<HTMLElement>('.p').forEach(fitText);
for (const job of [countVisit, pauseOffScreen, reveal, countUp, menu, forms, tabs, rails, fit]) setTimeout(job);
