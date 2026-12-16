// Lengths Google usually shows in full. A short title also reads well in a browser tab.
export const TITLE = { min: 20, max: 60 };
export const DESCRIPTION = { min: 120, max: 155 };

export function lengthNote(length: number, { min, max }: { min: number; max: number }) {
  if (!length) return { state: 'bad', text: 'Empty' } as const;
  if (length > max + 10) return { state: 'bad', text: 'Too long, Google will cut it' } as const;
  if (length > max) return { state: 'warn', text: 'A little long' } as const;
  if (length < min) return { state: 'warn', text: 'Could be longer' } as const;
  return { state: 'good', text: 'Good length' } as const;
}

export type Naming = { brand: string; suffix: string };
/** The title visitors see. The company name is added when it is not in there yet, the same way the website does it. */
export const fullTitle = (title: string, { brand, suffix }: Naming) => (title.includes(brand) ? title : title + suffix);
