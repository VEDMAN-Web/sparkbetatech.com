import type { Field } from '@/cms/fields';
import { SECTIONS } from '@/cms/sections';
import { JOB_KIND, JOB_PLACE } from '@/cms/jobs';

// The shared lists under "Content". Shape of each item: src/cms/types.ts.

export type ListName = 'services' | 'projects' | 'testimonials' | 'technologies' | 'authors' | 'jobs';
export type ListDef = {
  label: string; item: string; help: string;
  titleKey: string; textKey: string;
  /** Has a short name that other content points at. Made once from the title. */
  slug?: boolean;
  canHide: boolean;
  /** Shown under Careers in the menu, for the owner and HR only. */
  careers?: boolean;
  fields: Field[];
};

const tone: Field = { key: 'tone', label: 'Colour', kind: 'tone' };
const scene = SECTIONS.pageHero.fields.find((f) => f.key === 'scene') as Extract<Field, { kind: 'select' }>;

export const LISTS: Record<ListName, ListDef> = {
  services: {
    label: 'Services', item: 'service', titleKey: 'name', textKey: 'text', slug: true, canHide: true,
    help: 'What you offer. Shown on the homepage, the Services page and in the Services menu.',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', max: 40, required: true },
      { key: 'text', label: 'Short text', kind: 'textarea', max: 160, help: 'One or two lines shown on the service card.' },
      { key: 'path', label: 'Page it opens', kind: 'text', help: 'The page visitors see when they click this service.' },
      tone,
      { key: 'icon', label: 'Icon', kind: 'icon' },
      { ...scene, help: 'The small moving picture on the service card.' }
    ]
  },
  projects: {
    label: 'Projects', item: 'project', titleKey: 'name', textKey: 'text', slug: true, canHide: true,
    help: 'Work you have done. Shown in "Built by us" and on the Work page.',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', max: 40, required: true },
      { key: 'text', label: 'Short text', kind: 'textarea', max: 160, help: 'One line shown on the project card.' },
      { key: 'url', label: 'Link to the live project', kind: 'text', help: 'Where visitors can see it, for example https://example.com.' },
      { key: 'image', label: 'Picture', kind: 'image' },
      { key: 'phoneImage', label: 'Phone picture (optional)', kind: 'image', help: 'A tall picture of the project on a phone.' },
      { key: 'need', label: 'What was needed', kind: 'textarea', max: 300 },
      { key: 'built', label: 'What we built', kind: 'textarea', max: 300 },
      { key: 'tags', label: 'Tags', kind: 'lines', itemLabel: 'Tag', help: 'Short words such as "Mobile app" or "Development".' },
      tone
    ]
  },
  testimonials: {
    label: 'Reviews', item: 'review', titleKey: 'who', textKey: 'quote', canHide: true,
    help: 'What clients say about you. Only use words a real client gave you.',
    fields: [
      { key: 'quote', label: 'What they said', kind: 'textarea', max: 400, required: true },
      { key: 'who', label: 'Who said it', kind: 'text', max: 60, required: true },
      { key: 'what', label: 'What it was about', kind: 'text', max: 80, help: 'The work they hired you for, or their company.' },
      { key: 'stars', label: 'Stars (1 to 5)', kind: 'number', min: 1, max: 5 },
      tone
    ]
  },
  technologies: {
    label: 'Technologies', item: 'technology', titleKey: 'name', textKey: '', canHide: true,
    help: 'Tools you work with. Shown as a row of names and logos.',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', max: 30, required: true },
      { key: 'colour', label: 'Logo colour', kind: 'text', max: 7, help: 'Pick a colour, or write one such as #61DAFB.' },
      { key: 'logo', label: 'Logo drawing code (optional)', kind: 'textarea', max: 4000, help: 'Ask your developer for this. It is the outline of the logo as code. Leave it empty to show only the name.' }
    ]
  },
  authors: {
    label: 'Authors', item: 'author', titleKey: 'name', textKey: 'role', slug: true, canHide: false,
    help: 'People who write blog posts. A real name and role helps readers and Google trust the article.',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', max: 60, required: true },
      { key: 'role', label: 'Role', kind: 'text', max: 80, help: 'For example "CEO, SparkBeta Tech".' },
      { key: 'bio', label: 'About them', kind: 'textarea', max: 400 },
      { key: 'image', label: 'Photo', kind: 'image' },
      { key: 'links', label: 'Profile links', kind: 'lines', itemLabel: 'Link', help: 'Full addresses, such as a LinkedIn profile.' }
    ]
  },
  jobs: {
    label: 'Vacancies', item: 'vacancy', titleKey: 'title', textKey: 'department', slug: true, canHide: true, careers: true,
    help: 'Jobs people can apply for. Each open vacancy gets its own page with a form, and Google can show it in job search. Close it when you have found someone.',
    fields: [
      { key: 'title', label: 'Job title', kind: 'text', max: 60, required: true, help: 'The words people search for, such as "Flutter Developer". The web address is made from it.' },
      { key: 'department', label: 'Department', kind: 'text', max: 40, help: 'For example Software, Video and animation, Marketing or HR.' },
      { key: 'kind', label: 'Kind of job', kind: 'select', options: Object.entries(JOB_KIND).map(([value, label]) => ({ value, label })) },
      { key: 'place', label: 'Where they work', kind: 'select', options: Object.entries(JOB_PLACE).map(([value, label]) => ({ value, label })) },
      { key: 'city', label: 'City', kind: 'text', max: 40 },
      { key: 'experience', label: 'Experience', kind: 'text', max: 40, help: 'For example "2 to 4 years" or "Students and freshers".' },
      { key: 'openings', label: 'How many people', kind: 'number', min: 1, max: 99 },
      { key: 'salary', label: 'Pay (optional)', kind: 'text', max: 60, help: 'Shown on the page as you write it. Leave it empty to show nothing.' },
      { key: 'closes', label: 'Last day to apply (optional)', kind: 'date', help: 'After this day the vacancy closes by itself.' },
      { key: 'text', label: 'About the job', kind: 'textarea', max: 600, required: true, help: 'Two to four sentences in plain words.' },
      { key: 'duties', label: 'What they will do', kind: 'lines', itemLabel: 'Point' },
      { key: 'needs', label: 'What you look for', kind: 'lines', itemLabel: 'Point' },
      { key: 'plus', label: 'Good to have (optional)', kind: 'lines', itemLabel: 'Point' },
      tone,
      { key: 'icon', label: 'Icon', kind: 'icon' }
    ]
  }
};

export const isListName = (v: string): v is ListName => Object.hasOwn(LISTS, v);
