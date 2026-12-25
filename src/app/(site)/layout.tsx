import type { Viewport } from 'next';
import localFont from 'next/font/local';
import { getSettings } from '@/lib/content';
import { siteScript } from '@/lib/site-script';
import './site.css';

const font = localFont({ src: '../../fonts/schibsted-grotesk-latin-wght-normal.woff2', weight: '400 900', display: 'swap', variable: '--font', preload: true, adjustFontFallback: 'Arial' });
export const viewport: Viewport = { themeColor: '#f3f1ff' };

// The browser gets the next page ready while the visitor is about to click it.
const PREPARE = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/(api|admin|media)/*' } }] }, eagerness: 'moderate' }] });

// The top of a page waits for its font and pictures and then opens as one movement (src/site.ts
// gives the start). After 1.6 seconds it opens in any case. "first" = first page of this visit.
const OPENING = `(function(h){h.add('wait');try{if(!sessionStorage.sbt){sessionStorage.sbt=1;h.add('first')}}catch(e){}setTimeout(function(){h.remove('wait')},1600)})(document.documentElement.classList)`;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { tracking: t } = await getSettings();
  const id = (v?: string) => (v && /^[\w-]+$/.test(v) ? v : '');
  // Visitor counters wait until the page is ready and quiet, so they never slow it down.
  const add = (src: string) => `var s=document.createElement('script');s.async=1;s.src='${src}';document.head.append(s);`;
  const counters = [
    id(t.ga4) && `window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config','${id(t.ga4)}');addEventListener('lead',function(){gtag('event','generate_lead')});${add(`https://www.googletagmanager.com/gtag/js?id=${id(t.ga4)}`)}`,
    id(t.metaPixel) && `var n=window.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};window._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];fbq('init','${id(t.metaPixel)}');fbq('track','PageView');addEventListener('lead',function(){fbq('track','Lead')});${add('https://connect.facebook.net/en_US/fbevents.js')}`,
    id(t.clarity) && `window.clarity=window.clarity||function(){(clarity.q=clarity.q||[]).push(arguments)};${add(`https://www.clarity.ms/tag/${id(t.clarity)}`)}`
  ].filter(Boolean).map((c) => `(function(){${c}})();`).join('');
  // Run them when the browser has nothing else to do, so they never cut into scrolling or the opening.
  const later = counters && `addEventListener('load',function(){setTimeout(function(){var go=function(){${counters}};window.requestIdleCallback?requestIdleCallback(go,{timeout:4000}):go()},2500)});`;
  return (
    <html lang="en" className={font.variable}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: OPENING }} />
        {children}
        <script src={await siteScript()} defer />
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: PREPARE }} />
        {later && <script dangerouslySetInnerHTML={{ __html: later }} />}
      </body>
    </html>
  );
}
