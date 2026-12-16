// A field describes one thing an editor can change. The admin panel draws its
// form from these, and the server checks saved data against them.

export type Field =
  | { key: string; label: string; help?: string; kind: 'text'; max?: number; required?: boolean }
  | { key: string; label: string; help?: string; kind: 'textarea'; max?: number; required?: boolean }
  | { key: string; label: string; help?: string; kind: 'html' }
  | { key: string; label: string; help?: string; kind: 'number'; min?: number; max?: number }
  | { key: string; label: string; help?: string; kind: 'toggle' }
  | { key: string; label: string; help?: string; kind: 'date' }
  | { key: string; label: string; help?: string; kind: 'select'; options: readonly { value: string; label: string }[] }
  | { key: string; label: string; help?: string; kind: 'tone' }
  | { key: string; label: string; help?: string; kind: 'icon' }
  | { key: string; label: string; help?: string; kind: 'image' }
  | { key: string; label: string; help?: string; kind: 'link' }
  | { key: string; label: string; help?: string; kind: 'lines'; itemLabel: string }
  | { key: string; label: string; help?: string; kind: 'list'; itemLabel: string; titleKey?: string; fields: Field[]; max?: number };

// The six colours of the design. Saved as a number, 0 to 5.
export const TONES = [
  { value: 0, label: 'Blue', bg: '#DCEAFF', soft: '#EAF3FF', deep: '#C4DCFF', ink: '#2463D6' },
  { value: 1, label: 'Indigo', bg: '#E3E1FF', soft: '#F0EFFF', deep: '#D3CEFF', ink: '#5046D8' },
  { value: 2, label: 'Purple', bg: '#F0E1FF', soft: '#F8F0FF', deep: '#E6CEFF', ink: '#8A3BD0' },
  { value: 3, label: 'Pink', bg: '#FFE0EE', soft: '#FFF0F6', deep: '#FFCBE0', ink: '#C2306F' },
  { value: 4, label: 'Orange', bg: '#FFE8D2', soft: '#FFF4E8', deep: '#FFDAB5', ink: '#A85208' },
  { value: 5, label: 'Green', bg: '#D8F5EA', soft: '#EBFBF4', deep: '#BEEEDA', ink: '#0D7550' }
] as const;

export type Tone = 0 | 1 | 2 | 3 | 4 | 5;
export const tone = (t: unknown) => TONES[(Number(t) || 0) % 6];

export type Link = { label: string; href: string };
