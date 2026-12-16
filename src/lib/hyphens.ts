import 'server-only';
import { hyphenateSync } from 'hyphen/en-gb';

/** Every long lower-case word in the content, with its allowed break points: "auto-ma-tion". */
export function hyphenList(content: unknown): string {
  const words = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') for (const w of v.replace(/<[^>]+>/g, ' ').match(/[A-Za-z]{6,}/g) ?? []) if (w[0] === w[0].toLowerCase()) words.add(w.toLowerCase());
    if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(content);
  return [...words].map((w) => hyphenateSync(w, { hyphenChar: '-', minWordLength: 6 }).split('-'))
    // at least three letters on each side of a break
    .map((p) => { while (p.length > 1 && p[0].length < 3) p.splice(0, 2, p[0] + p[1]); while (p.length > 1 && p[p.length - 1].length < 3) p.push(p.splice(-2).join('')); return p; })
    .filter((p) => p.length > 1).map((p) => p.join('-')).join(' ');
}
