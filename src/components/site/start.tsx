'use client';
import { useEffect } from 'react';

let started = false;
export function Start() {
  useEffect(() => {
    if (started) return;
    started = true;
    void import('./motion').then((m) => { m.pauseOffScreen(); m.menu(); m.tabs(); m.rails(); m.forms(); });
    void import('./fit').then((m) => document.querySelectorAll<HTMLElement>('.p').forEach(m.fitText));
  }, []);
  return null;
}
