import type { Viewport } from 'next';
import localFont from 'next/font/local';
import Script from 'next/script';
import { getSettings } from '@/lib/content';
import { Start } from '@/components/site/start';
import './site.css';

const font = localFont({ src: '../../fonts/schibsted-grotesk-latin-wght-normal.woff2', weight: '400 900', display: 'swap', variable: '--font', preload: true, adjustFontFallback: 'Arial' });
export const viewport: Viewport = { themeColor: '#f3f1ff' };

// The browser gets the next page ready while the visitor is about to click it.
const PREPARE = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: '/*' }, { not: { href_matches: '/(api|admin|media)/*' } }] }, eagerness: 'moderate' }] });

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { tracking: t } = await getSettings();
  const id = (v?: string) => (v && /^[\w-]+$/.test(v) ? v : '');
  return (
    <html lang="en" className={font.variable}>
      <body>
        {children}
        <Start />
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: PREPARE }} />
        {id(t.ga4) && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${id(t.ga4)}`} strategy="lazyOnload" /><Script id="ga" strategy="lazyOnload">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id(t.ga4)}');addEventListener('lead',()=>gtag('event','generate_lead'))`}</Script></>}
        {id(t.metaPixel) && <Script id="px" strategy="lazyOnload">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id(t.metaPixel)}');fbq('track','PageView');addEventListener('lead',()=>fbq('track','Lead'))`}</Script>}
        {id(t.clarity) && <Script id="cl" strategy="lazyOnload">{`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,"clarity","script","${id(t.clarity)}")`}</Script>}
      </body>
    </html>
  );
}
