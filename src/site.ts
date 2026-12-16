// The only script on the public website. Built to public/site.js by scripts/site-js.mjs.
import { countVisit, forms, menu, pauseOffScreen, rails, tabs } from './components/site/motion';
import { threads } from './components/site/threads';
import { fitText } from './components/site/fit';

countVisit(); pauseOffScreen(); menu(); tabs(); rails(); forms();
document.querySelectorAll<HTMLElement>('.p').forEach(fitText);

// The homepage threads start once the page has finished loading, so they never slow down opening it.
const later = () => setTimeout(threads, 60);
if (document.readyState === 'complete') later(); else addEventListener('load', later);
