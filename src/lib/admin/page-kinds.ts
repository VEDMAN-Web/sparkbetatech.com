export const PAGE_KINDS = [
  { value: 'service', label: 'Service' },
  { value: 'industry', label: 'Industry' },
  { value: 'company', label: 'Company' },
  { value: 'page', label: 'Other page' }
] as const;

const TOPS = ['homeHero', 'pageHero', 'contactHero'];
/** A page top holds the main heading. The website shows it only as the first section. */
export const isTop = (type: string) => TOPS.includes(type);
