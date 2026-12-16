// The only script on the public website. Built to public/site.js by scripts/site-js.mjs.
import { forms, menu, pauseOffScreen, rails, tabs } from './components/site/motion';
import { fitText } from './components/site/fit';

pauseOffScreen(); menu(); tabs(); rails(); forms();
document.querySelectorAll<HTMLElement>('.p').forEach(fitText);
