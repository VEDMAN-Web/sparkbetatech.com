'use client';
import { useSyncExternalStore } from 'react';

const query = '(min-width: 1181px)';
const watch = (change: () => void) => {
  const m = matchMedia(query);
  m.addEventListener('change', change);
  return () => m.removeEventListener('change', change);
};
/** True when there is room for the form and the preview side by side. */
export const useWide = () => useSyncExternalStore(watch, () => matchMedia(query).matches, () => true);
