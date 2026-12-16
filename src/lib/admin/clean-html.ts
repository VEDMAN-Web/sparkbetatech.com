import 'server-only';
import sanitizeHtml from 'sanitize-html';

const siteHost = () => {
  try { return new URL(process.env.SITE_URL || '').host; } catch { return ''; }
};

const isOtherSite = (href: string) => {
  try { return new URL(href).host !== siteHost(); } catch { return false; }
};

/** Keeps only what the text editor can make. */
export function cleanHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: ['h2', 'h3', 'p', 'strong', 'em', 'a', 'ul', 'ol', 'li', 'blockquote', 'img', 'hr', 'br'],
    allowedAttributes: { a: ['href', 'rel'], img: ['src', 'alt', 'width', 'height', 'loading'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      b: 'strong',
      i: 'em',
      a: (tagName, { href = '' }) => ({ tagName, attribs: { href, ...(/^https?:/i.test(href) && isOtherSite(href) && { rel: 'noopener' }) } as sanitizeHtml.Attributes }),
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } })
    },
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src
  }).replace(/(<p><\/p>\s*)+$/, '');
}
