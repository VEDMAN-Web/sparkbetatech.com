import type { Field } from './fields';

export type SectionDef = {
  type: string;
  label: string;
  group: 'Top of page' | 'Services' | 'Proof' | 'Text' | 'Lists' | 'Contact' | 'Blog' | 'Careers';
  help: string;
  /** Name of a shared list this section shows. Edited on its own screen in the admin. */
  uses?: 'services' | 'projects' | 'testimonials' | 'technologies' | 'posts' | 'settings' | 'jobs';
  fields: Field[];
};

const text = (key: string, label: string, max?: number, help?: string): Field => ({ key, label, kind: 'text', max, help });
const area = (key: string, label: string, max?: number, help?: string): Field => ({ key, label, kind: 'textarea', max, help });
const link = (key: string, label: string): Field => ({ key, label, kind: 'link' });
const lines = (key: string, label: string, itemLabel = 'Line'): Field => ({ key, label, kind: 'lines', itemLabel });
const list = (key: string, label: string, itemLabel: string, fields: Field[], titleKey = 'title'): Field => ({ key, label, kind: 'list', itemLabel, fields, titleKey });
const pick = (key: string, label: string, options: [string, string][], help?: string): Field => ({ key, label, kind: 'select', help, options: options.map(([value, l]) => ({ value, label: l })) });
const tone: Field = { key: 'tone', label: 'Colour', kind: 'tone' };
const icon: Field = { key: 'icon', label: 'Icon', kind: 'icon' };
const title = text('title', 'Heading', 90);
const lead = area('lead', 'Line under the heading', 220);
const wash: Field = { key: 'wash', label: 'Soft colour behind this section', kind: 'toggle' };
const anchor = text('anchor', 'Link name', 40, 'Optional. Lets a button jump here, for example "contact" for #contact.');

const SCENES: [string, string][] = [['agent', 'AI agent chat'], ['auto', 'Documents being filed'], ['app', 'Phone app'], ['web', 'Website being used'], ['res', 'Result dial'], ['vid', 'Video edit'], ['gpu', 'GPU server racks'], ['people', 'The team as dots'], ['none', 'No picture']];

const DEFS: SectionDef[] = [
  { type: 'homeHero', label: 'Homepage top', group: 'Top of page', help: 'The big heading with the moving threads and the turning logo.', fields: [
    text('title', 'Main heading', 60, 'This is the H1. Keep the main topic in it.'), area('lead', 'Text under it', 200), link('primary', 'Main button'), link('secondary', 'Second button'),
    list('stats', 'Numbers strip', 'Number', [text('value', 'Number', 8), text('label', 'Label', 40)], 'value') ] },
  { type: 'pageHero', label: 'Page top', group: 'Top of page', help: 'Heading, text and buttons at the top of an inner page.', fields: [
    text('title', 'Main heading', 70, 'This is the H1. Keep the main topic in it.'), area('lead', 'Text under it', 240), link('primary', 'Main button'), link('secondary', 'Second button'), tone, pick('scene', 'Moving picture', SCENES),
    pick('align', 'Layout', [['split', 'Text left, picture right'], ['center', 'Centred, no picture']]) ] },

  { type: 'servicesGrid', label: 'What we do', group: 'Services', help: 'Cards for every service.', uses: 'services', fields: [title, lead, anchor] },
  { type: 'serviceLinks', label: 'Links to services', group: 'Services', help: 'Small cards that link to each service page.', uses: 'services', fields: [title, lead, { key: 'short', label: 'Names only', kind: 'toggle' }, { key: 'limit', label: 'How many (0 = all)', kind: 'number', min: 0, max: 12 }] },
  { type: 'teamTabs', label: 'Where would you start?', group: 'Services', help: 'Tabs for each team, with what AI does and what people keep.', fields: [title, lead,
    list('tabs', 'Teams', 'Team', [text('name', 'Tab name', 20), text('title', 'Heading', 60), text('connects', 'Connects to', 80), lines('points', 'What AI takes on', 'Point'), text('human', 'What your team keeps', 80), link('cta', 'Button'), pick('scene', 'Moving picture', [['sales', 'Sales board'], ['support', 'Support answers'], ['finance', 'Invoice match'], ['hiring', 'Hiring shortlist'], ['ops', 'Morning report']]), tone], 'name')] },
  { type: 'resultsCharts', label: 'Agree on the result', group: 'Services', help: 'Results as a Service, with moving example charts.', fields: [title, lead,
    list('steps', 'Steps', 'Step', [text('title', 'Name', 30), text('text', 'Text', 110)]),
    list('charts', 'Example charts', 'Chart', [text('title', 'What is measured', 60), { key: 'value', label: 'Number', kind: 'number' }, text('unit', 'Unit', 6), text('left', 'Left note', 30), text('right', 'Right note', 40), pick('kind', 'Chart', [['line', 'Rising line'], ['bars', 'Bars'], ['ring', 'Ring'], ['compare', 'Before and after']])])] },
  { type: 'industries', label: 'Industries', group: 'Services', help: 'Small cards with a photo for each industry.', uses: 'technologies', fields: [title, lead,
    list('items', 'Industries', 'Industry', [text('title', 'Name', 30), text('text', 'Text', 90), { key: 'image', label: 'Photo', kind: 'image' }, tone, text('href', 'Link (optional)', 120)]), text('techTitle', 'Heading above the technology row', 70)] },
  { type: 'steps', label: 'Steps', group: 'Services', help: 'A numbered path, such as How we work.', fields: [title, lead, anchor, { key: 'pictures', label: 'Show the small moving pictures', kind: 'toggle' }, list('items', 'Steps', 'Step', [text('title', 'Name', 30), text('text', 'Text', 110)])] },

  { type: 'projectsRail', label: 'Built by us', group: 'Proof', help: 'Projects in a row that moves by itself and can be swiped.', uses: 'projects', fields: [title, lead, anchor] },
  { type: 'projectsList', label: 'Projects, full list', group: 'Proof', help: 'Every project with its story. Used on the Work page.', uses: 'projects', fields: [] },
  { type: 'reviews', label: 'What clients say', group: 'Proof', help: 'Client reviews.', uses: 'testimonials', fields: [title, lead] },
  { type: 'videoStrip', label: 'Video thumbnails', group: 'Proof', help: 'Video covers that move one by one. Each opens the address of the button.', fields: [title, lead, link('cta', 'Button'), { key: 'wide', label: 'Covers in a full row under the text', kind: 'toggle' }, list('images', 'Covers', 'Cover', [{ key: 'image', label: 'Picture', kind: 'image' }, text('alt', 'Name under the cover', 26)], 'alt')] },
  { type: 'brands', label: 'Our brands', group: 'Proof', help: 'Cards that link to other sites.', fields: [title, list('items', 'Brands', 'Brand', [icon, tone, text('title', 'Name', 40), text('text', 'Text', 90), text('href', 'Link', 200)])] },
  { type: 'tools', label: 'Tools and technology', group: 'Proof', help: 'A row of technology names. Known names get their logo.', uses: 'technologies', fields: [title, lines('items', 'Names', 'Name')] },

  { type: 'splitList', label: 'Text with a moving panel', group: 'Text', help: 'Heading, checklist and a picture beside it.', fields: [text('tag', 'Small label above the heading', 40, 'Optional, for example "New: AI data center".'), title, lead, lines('points', 'Checklist', 'Point'), tone,
    pick('panel', 'Moving panel', [['agentLog', 'Agent’s morning'], ['invoiceCheck', 'Invoice check'], ['storeListing', 'App store listing'], ['editPanel', 'Editing a page'], ['agreement', 'One-page agreement'], ['formats', 'Video formats'], ['comments', 'Comments on a video'], ['gpuRack', 'GPU servers at work']]),
    pick('side', 'Panel side', [['right', 'Right'], ['left', 'Left']]), link('cta', 'Button (optional)'), wash] },
  { type: 'statement', label: 'Statement', group: 'Text', help: 'A heading with a few paragraphs beside it.', fields: [title, text('strong', 'First line, larger', 140), lines('paragraphs', 'Paragraphs', 'Paragraph')] },
  { type: 'richText', label: 'Free text', group: 'Text', help: 'Text you write yourself, with headings, lists, links and pictures.', fields: [title, { key: 'html', label: 'Text', kind: 'html' }] },
  { type: 'notice', label: 'Notice bar', group: 'Text', help: 'One message with a button.', fields: [icon, tone, title, area('text', 'Text', 240), link('cta', 'Button'), wash] },

  { type: 'iconList', label: 'List with icons', group: 'Lists', help: 'Short points, each with an icon.', fields: [title, lead, wash, list('items', 'Points', 'Point', [icon, tone, text('title', 'Name', 40), text('text', 'Text', 110)])] },
  { type: 'cards', label: 'Colour cards', group: 'Lists', help: 'Coloured cards with text or a checklist.', fields: [title, lead, wash, list('items', 'Cards', 'Card', [text('title', 'Name', 40), tone, area('text', 'Text', 160), lines('points', 'Checklist (instead of text)', 'Point'), { key: 'crosses', label: 'Show crosses instead of ticks', kind: 'toggle' }, icon])] },
  { type: 'flow', label: 'Five-step flow', group: 'Lists', help: 'A moving path, such as one invoice from arrival to posting.', fields: [title, lead, list('items', 'Stops', 'Stop', [icon, tone, text('title', 'Name', 24), text('text', 'Text', 50)])] },
  { type: 'workRows', label: 'Work rows', group: 'Lists', help: 'Rows that show where work comes from and where it goes.', fields: [title, lead, wash, list('items', 'Rows', 'Row', [icon, tone, text('title', 'Name', 40), text('text', 'Text', 70), text('from', 'From', 20), text('to', 'To', 20)])] },
  { type: 'phones', label: 'Phone screens', group: 'Lists', help: 'Three phone screens with a caption each.', fields: [title, lead, list('items', 'Phones', 'Phone', [pick('screen', 'Screen', [['customer', 'Customer app'], ['staff', 'Staff app'], ['panel', 'Control panel']]), text('title', 'Name', 40), text('text', 'Text', 90)])] },
  { type: 'siteTypes', label: 'Kinds of website', group: 'Lists', help: 'Small page drawings with a caption each.', fields: [title, lead, list('items', 'Kinds', 'Kind', [pick('wire', 'Drawing', [['company', 'Company site'], ['store', 'Store'], ['platform', 'Platform'], ['redesign', 'Redesign'], ['assistant', 'Assistant'], ['care', 'Care']]), tone, text('title', 'Name', 40), text('text', 'Text', 100)])] },
  { type: 'measures', label: 'Numbers to agree on', group: 'Lists', help: 'Cards with a tiny chart.', fields: [title, lead, list('items', 'Measures', 'Measure', [tone, text('title', 'Name', 40), text('text', 'Text', 90), pick('chart', 'Chart', [['up', 'Rising line'], ['down', 'Falling line'], ['bars', 'Bars'], ['ring', 'Ring']])])] },
  { type: 'compare', label: 'Comparison table', group: 'Lists', help: 'Two choices side by side.', fields: [title, lead, anchor, wash, text('colA', 'First choice', 40), text('colB', 'Second choice', 40), { key: 'strongB', label: 'Highlight the second choice', kind: 'toggle' }, list('rows', 'Rows', 'Row', [text('label', 'Question', 50), text('a', 'First choice', 90), text('b', 'Second choice', 90)], 'label')] },
  { type: 'languages', label: 'One question, many languages', group: 'Lists', help: 'A moving row of the same question.', fields: [title, lines('items', 'Questions', 'Question')] },
  { type: 'faq', label: 'Questions and answers', group: 'Lists', help: 'Questions buyers ask. Also read by search engines and AI assistants.', fields: [title, list('items', 'Questions', 'Question', [text('q', 'Question', 120), area('a', 'Answer', 600)], 'q')] },

  { type: 'blogLatest', label: 'Latest blog posts', group: 'Blog', help: 'The newest posts.', uses: 'posts', fields: [title, lead, link('cta', 'Button'), { key: 'count', label: 'How many', kind: 'number', min: 1, max: 6 }] },
  { type: 'blogList', label: 'All blog posts', group: 'Blog', help: 'Every post. Used on the Blog page.', uses: 'posts', fields: [] },

  { type: 'jobList', label: 'Open vacancies', group: 'Careers', help: 'Every open vacancy from Careers in the menu. Each one has its own page with a form.', uses: 'jobs', fields: [title, lead, anchor, text('empty', 'Text when nothing is open', 200)] },
  { type: 'applyForm', label: 'Application form', group: 'Careers', help: 'A form to apply with a CV, also when no vacancy fits. Applications arrive under Careers.', uses: 'jobs', fields: [title, lead, anchor, text('button', 'Form button', 30)] },

  { type: 'contactHero', label: 'Contact page top', group: 'Contact', help: 'Heading, contact details and the full form.', uses: 'settings', fields: [text('title', 'Main heading', 70, 'This is the H1.'), area('lead', 'Text under it', 200), text('button', 'Form button', 30)] },
  { type: 'contactBlock', label: 'Contact with short form', group: 'Contact', help: 'The closing section with a short form. Put it last.', uses: 'settings', fields: [title, lead, text('button', 'Form button', 30), anchor] },
  { type: 'gpuForm', label: 'GPU request form', group: 'Contact', help: 'A form to ask for servers and GPUs on rent. Requests arrive under Enquiries.', fields: [title, lead, lines('points', 'Checklist', 'Point'), text('button', 'Form button', 30), anchor] },
  { type: 'location', label: 'Find us', group: 'Contact', help: 'Map drawing with address, hours, phone and email.', uses: 'settings', fields: [title] },
  { type: 'cta', label: 'Closing message', group: 'Contact', help: 'A last line with one button. Put it last.', fields: [title, lead, link('cta', 'Button')] }
];

export const SECTIONS: Record<string, SectionDef> = Object.fromEntries(DEFS.map((d) => [d.type, d]));
export const SECTION_LIST = DEFS;

/** Empty starting values for a section an editor adds. */
export function blankFor(fields: Field[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.kind === 'list' || f.kind === 'lines') out[f.key] = [];
    else if (f.kind === 'toggle') out[f.key] = false;
    else if (f.kind === 'number' || f.kind === 'tone') out[f.key] = 0;
    else if (f.kind === 'link') out[f.key] = { label: '', href: '' };
    else if (f.kind === 'select') out[f.key] = f.options[0].value;
    else if (f.kind === 'icon') out[f.key] = 'check';
    else out[f.key] = '';
  }
  return out;
}
