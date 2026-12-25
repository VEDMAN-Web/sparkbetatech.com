'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Marketing } from '@/lib/admin/meta';
import { call, type CallError } from './api';
import { useLive } from './useLive';

type State = { data: Marketing | null; error: string; missing: boolean; busy: boolean };

/** Ad numbers for a period. They update by themselves; the server asks Meta at most every 5 minutes. */
export function useMarketing(range: string) {
  const [state, setState] = useState<State>({ data: null, error: '', missing: false, busy: true });
  const asked = useRef(0);
  // quiet: an update by itself. When it fails the numbers on screen simply stay until the next one.
  const load = useCallback(async (quiet = false) => {
    const mine = ++asked.current; // only the newest question may answer
    if (!quiet) setState((s) => ({ ...s, busy: true }));
    try {
      const data = await call<Marketing>('GET', `marketing?range=${range}`);
      if (mine === asked.current) setState({ data, error: '', missing: false, busy: false });
    } catch (err) {
      if (mine === asked.current) setState((s) => (quiet && s.data ? { ...s, busy: false } : { ...s, error: (err as Error).message, missing: !!(err as CallError).body?.missing, busy: false }));
    }
  }, [range]);
  useEffect(() => { load(); }, [load]);
  useLive(() => { if (!state.busy && !state.missing) load(true); });
  return { ...state, load };
}

/** Today's total of all websites in one sentence. */
export function headline({ today, sites }: Marketing) {
  if (!today) return null;
  const sum = (key: 'spend' | 'link_clicks' | 'leads') => sites.reduce((n, s) => n + (today[s.key]?.[key] ?? 0), 0);
  return { spend: sum('spend'), clicks: sum('link_clicks'), leads: sum('leads') };
}
