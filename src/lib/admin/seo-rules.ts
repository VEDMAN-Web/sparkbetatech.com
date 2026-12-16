// Lengths Google usually shows in full.
export const TITLE = { min: 50, max: 60 };
export const DESCRIPTION = { min: 120, max: 155 };

export function lengthNote(length: number, { min, max }: { min: number; max: number }) {
  if (!length) return { state: 'bad', text: 'Empty' } as const;
  if (length > max + 10) return { state: 'bad', text: 'Too long, Google will cut it' } as const;
  if (length > max) return { state: 'warn', text: 'A little long' } as const;
  if (length < min) return { state: 'warn', text: 'Could be longer' } as const;
  return { state: 'good', text: 'Good length' } as const;
}
