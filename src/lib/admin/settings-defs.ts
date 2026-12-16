import type { Field } from '@/cms/fields';

// The Settings screen. Each group edits one part of the single "site" document.

const t = (key: string, label: string, max?: number, help?: string): Field => ({ key, label, kind: 'text', max, help });
const links = (key: string, label: string): Field => ({
  key, label, kind: 'list', itemLabel: 'Link', titleKey: 'label', fields: [t('label', 'Words shown', 40), t('href', 'Where it goes')]
});

export type SettingsGroup = { key: string; label: string; help: string; ownerOnly?: boolean; parts: { path: string; title: string; fields: Field[] }[] };

export const SETTINGS: SettingsGroup[] = [
  { key: 'brand', label: 'Company', help: 'Your company name and the lines used across the site.', parts: [{ path: 'brand', title: 'Company', fields: [
    t('name', 'Company name', 60), t('legalName', 'Legal name', 100, 'The registered name, used in the footer and for Google.'), t('tagline', 'Tagline', 120),
    { key: 'footerText', label: 'Text in the footer', kind: 'textarea', max: 240 }, t('founded', 'Year founded', 4)
  ] }] },
  { key: 'contact', label: 'Contact', help: 'Shown on the contact page, in the footer and to Google.', parts: [
    { path: 'contact', title: 'Contact details', fields: [
      t('phone', 'Phone', 30), t('whatsapp', 'WhatsApp number', 30, 'Start with the country code, for example +91.'), t('email', 'Email', 100), t('careersEmail', 'Email for job applications', 100),
      t('hours', 'Opening hours', 120, 'The full line shown on the contact page.'), t('footerHours', 'Opening hours, short', 60, 'The shorter line used in the footer.')
    ] },
    { path: 'contact.address', title: 'Address', fields: [t('street', 'Street and building', 160), t('city', 'City', 60), t('region', 'State', 60), t('postcode', 'PIN code', 12), t('country', 'Country', 60)] },
    { path: 'contact', title: 'Map', fields: [
      { ...t('mapUrl', 'Google Maps link'), help: 'Open your office in Google Maps, press Share, then copy the link.' },
      { key: 'lat', label: 'Latitude', kind: 'number', min: -90, max: 90, help: 'Right-click your office in Google Maps. The first number is the latitude.' },
      { key: 'lng', label: 'Longitude', kind: 'number', min: -180, max: 180, help: 'The second number Google Maps shows.' }
    ] }
  ] },
  { key: 'menus', label: 'Menu and footer', help: 'Links at the top and the bottom of every page. The Services menu fills itself from Content, Services.', parts: [
    { path: '', title: 'Top menu', fields: [links('nav', 'Links'), { key: 'navButton', label: 'Button', kind: 'link' }] },
    { path: '', title: 'Footer', fields: [{ key: 'footer', label: 'Columns', kind: 'list', itemLabel: 'Column', titleKey: 'title', fields: [t('title', 'Heading', 40), links('links', 'Links')] }] }
  ] },
  { key: 'social', label: 'Social', help: 'Your pages on other websites, such as LinkedIn and Instagram.', parts: [{ path: '', title: 'Social pages', fields: [links('social', 'Links')] }] },
  { key: 'seo', label: 'Google', help: 'Used when a page does not have its own Google settings.', parts: [{ path: 'seo', title: 'Google', fields: [
    t('titleSuffix', 'Words added after every title', 30, 'For example "| SparkBeta Tech".'),
    { key: 'defaultDescription', label: 'Description for pages without one', kind: 'textarea', max: 155 },
    { key: 'shareImage', label: 'Share picture for pages without one', kind: 'image', help: 'The picture shown when someone shares a link on WhatsApp or LinkedIn. Best size: 1200 by 630.' },
    t('googleVerify', 'Google Search Console code', 100, 'The code Google gives you to prove the site is yours.'), t('bingVerify', 'Bing code', 100, 'The code Bing gives you to prove the site is yours.')
  ] }] },
  { key: 'tracking', label: 'Tracking codes', help: 'These count visitors and ad results. Leave a box empty to switch it off.', ownerOnly: true, parts: [{ path: 'tracking', title: 'Tracking codes', fields: [
    t('ga4', 'Google Analytics ID', 20, 'Starts with G-.'), t('metaPixel', 'Meta pixel ID', 20, 'A long number from Meta Events Manager.'), t('clarity', 'Microsoft Clarity ID', 20, 'A short code from your Clarity project.')
  ] }] }
];

export const getPart = (settings: any, path: string): Record<string, any> => (path ? path.split('.').reduce((o, k) => o?.[k], settings) : settings) ?? {};

/** A copy of the settings with one part changed. */
export function setPart(settings: any, path: string, value: Record<string, unknown>): any {
  if (!path) return value;
  const [head, ...rest] = path.split('.');
  return { ...settings, [head]: setPart(settings?.[head] ?? {}, rest.join('.'), value) };
}
