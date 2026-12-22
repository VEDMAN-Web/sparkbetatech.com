import type { Field } from '@/cms/fields';
import type { SettingsGroup } from './settings-defs';

// The AI site screen (ai.sparkbetatech.com). Each path here is a slot in edit/edit.html of the
// ai-sparkbetatech repo, so a new box needs a slot with the same name there.

const t = (key: string, label: string, max: number, help?: string, required = true): Field => ({ key, label, kind: 'text', max, help, required });
const area = (key: string, label: string, max: number, help?: string, required = true): Field => ({ key, label, kind: 'textarea', max, help, required });
const heading = (path: string, title: string, text = true) => ({ path: `titles.${path}`, title, fields: [t('title', 'Heading', 60), ...(text ? [area('text', 'Text beside it', 160)] : [])] });
const card = (path: string, title: string) => ({ path, title, fields: [t('title', 'Name', 40), area('text', 'Text', 110, 'Two short lines look best.')] });

export const AI_SITE: SettingsGroup[] = [
  { key: 'top', label: 'Top of the page', help: 'The first thing visitors see. Keep it short.', parts: [
    { path: 'top', title: 'Headline', fields: [
      t('headline', 'Headline', 45, 'Up to 45 letters stays on one line on a computer.'),
      area('text', 'Line below the headline', 100, 'Up to 100 letters stays on one line on a computer.'),
      t('button', 'Main button', 26, 'Used at the top, in the menu bar and on the form.'), t('button2', 'Second button', 26, 'Goes to your live projects.')
    ] },
    { path: 'facts', title: 'Four numbers', fields: [1, 2, 3, 4].flatMap((n) => [t(`n${n}`, `Number ${n}`, 8), t(`l${n}`, `Words beside number ${n}`, 28)]) }
  ] },
  { key: 'headings', label: 'Headings', help: 'The heading of each part of the page, from top to bottom.', parts: [
    heading('ai', 'AI services'), heading('apps', 'Mobile apps'), heading('saas', 'SaaS'), heading('work', 'Live projects', false), heading('steps', 'How it works'), heading('faq', 'Questions', false), heading('end', 'Contact form')
  ] },
  { key: 'services', label: 'AI services', help: 'The six cards under the AI services heading.', parts: [1, 2, 3, 4, 5, 6].map((n) => card(`services.s${n}`, `Card ${n}`)) },
  { key: 'steps', label: 'Steps', help: 'The four steps under How it works.', parts: [1, 2, 3, 4].map((n) => card(`steps.s${n}`, `Step ${n}`)) },
  { key: 'reviews', label: 'Reviews', help: 'What clients said. Use only real words from real clients.', parts: [{ path: '', title: 'Reviews', fields: [
    { key: 'reviews', label: 'Up to three reviews', kind: 'list', itemLabel: 'Review', titleKey: 'quote', max: 3, fields: [area('quote', 'What they said', 120, 'Write it without quotation marks.'), t('who', 'Who said it', 60)] }
  ] }] },
  { key: 'faqs', label: 'Questions', help: 'Questions and answers. Google can read these too.', parts: [{ path: '', title: 'Questions and answers', fields: [
    { key: 'faqs', label: 'Questions', kind: 'list', itemLabel: 'Question', titleKey: 'question', max: 15, help: 'Click one to open it. Drag to change the order.', fields: [t('question', 'Question', 90), area('answer', 'Answer', 400)] }
  ] }] },
  { key: 'contact', label: 'Contact', help: 'Shown beside the form and at the bottom of the page.', parts: [{ path: 'contact', title: 'Contact', fields: [
    t('phone', 'Phone number', 24, 'Start with the country code, for example +91.'), t('address', 'Address', 80)
  ] }] },
  { key: 'seo', label: 'Google', help: 'How the page looks in Google and when someone shares the link.', parts: [{ path: 'seo', title: 'Google', fields: [
    t('title', 'Title in Google', 60), area('description', 'Description in Google', 155),
    { key: 'image', label: 'Share picture', kind: 'image', help: 'Shown when the link is shared on WhatsApp or LinkedIn. Best size: 1200 by 630. Leave it empty to use the picture of the page.' }
  ] }] }
];
