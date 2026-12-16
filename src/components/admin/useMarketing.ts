'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Marketing } from '@/lib/admin/meta';
import { call, type CallError } from './api';

type State = { data: Marketing | null; error: string; missing: boolean; busy: boolean };

/** Ad numbers for a period. They load again every 5 minutes. */
export function useMarketing(range: string) {
  const [state, setState] = useState<State>({ data: null, error: '', missing: false, busy: true });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, busy: true }));
    try {
      const data = await call<Marketing>('GET', `marketing?range=${range}`);
      setState({ data, error: '', missing: false, busy: false });
    } catch (err) {
      setState((s) => ({ ...s, error: (err as Error).message, missing: !!(err as CallError).body?.missing, busy: false }));
    }
  }, [range]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 5 * 60_000);
    return () => clearInterval(timer);
  }, [load]);
  return { ...state, load };
}

/** Today's total of all websites in one sentence. */
export function headline({ today, sites }: Marketing) {
  if (!today) return null;
  const sum = (key: 'spend' | 'link_clicks' | 'leads') => sites.reduce((n, s) => n + (today[s.key]?.[key] ?? 0), 0);
  return { spend: sum('spend'), clicks: sum('link_clicks'), leads: sum('leads') };
}
