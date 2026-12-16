import { DESCRIPTION, fullTitle, lengthNote, TITLE, type Naming } from '@/lib/admin/seo-rules';
import type { PostContent } from './PostEditor';

/** The list beside the article: what a good post has, and what is still missing. */
export function checkPost(p: PostContent, naming: Naming) {
  const words = p.html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  const headings = p.html.split('<h2').length - 1;
  const noAlt = (p.html.match(/<img\b[^>]*>/g) ?? []).filter((tag) => !/\balt="[^"]+"/.test(tag)).length + (p.cover && !p.coverAlt ? 1 : 0);
  const title = fullTitle(p.seo.title || p.title, naming).length;
  const description = p.seo.description.length;
  return [
    { ok: words >= 600, text: `At least 600 words (now ${words})` },
    { ok: headings >= 2, text: `Two or more headings (now ${headings})` },
    { ok: /href="[^"]*\/services/.test(p.html), text: 'A link to a service in the text' },
    { ok: !!p.service && !!p.author, text: 'Service and author chosen' },
    { ok: p.takeaways.filter(Boolean).length >= 2 && !!p.excerpt, text: 'Short text and "In short" filled in' },
    { ok: lengthNote(title, TITLE).state === 'good', text: `Google title of ${TITLE.min} to ${TITLE.max} letters (now ${title})` },
    { ok: lengthNote(description, DESCRIPTION).state === 'good', text: `Google description of ${DESCRIPTION.min} to ${DESCRIPTION.max} letters (now ${description})` },
    { ok: noAlt === 0, text: noAlt ? `${noAlt} ${noAlt === 1 ? 'picture has' : 'pictures have'} no description` : 'All pictures have a description' }
  ];
}
