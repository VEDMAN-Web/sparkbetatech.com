// The threads behind the homepage logo, drawn at the exact pixels of the screen.
// The page first shows them as pictures (public/img/threads). A canvas then takes over with the
// same shapes and movement, only sharper and brighter. It is drawn in the background by
// threads-worker.ts and rests when nobody can see it. Old browsers keep the pictures.
import type { Line, ToWorker } from './threads-shared';

declare const THREADS_WORKER: string; // the address, filled in by scripts/site-js.mjs

/** "M0 5c1 2 3 4 5 6 …" to a flat list of points from 0 to 1. */
function points(d: string, w: number, h: number) {
  const n = d.match(/-?\d*\.?\d+/g)!.map(Number), out = [n[0] / w, n[1] / h];
  let x = n[0], y = n[1];
  for (let i = 2; i + 5 < n.length; i += 6) {
    for (let k = 0; k < 6; k += 2) out.push((x + n[i + k]) / w, (y + n[i + k + 1]) / h);
    x += n[i + 4]; y += n[i + 5];
  }
  return out;
}

async function read(box: HTMLElement) {
  const lines: Line[] = [], sparks: { line: Line; time: number; delay: number }[] = [];
  await Promise.all([...box.querySelectorAll<HTMLElement>('.th')].map(async (th, layer) => {
    const src = /url\("?(.*?)"?\)/.exec(getComputedStyle(th).getPropertyValue('--i'))![1];
    const svg = new DOMParser().parseFromString(await (await fetch(src)).text(), 'image/svg+xml');
    const [, , w, h] = svg.documentElement.getAttribute('viewBox')!.split(' ').map(Number);
    const mine = [...svg.querySelectorAll('path')].map((p, i) => ({ p: points(p.getAttribute('d')!, w, h), c: 'abcde'.indexOf(/#(\w)/.exec(p.getAttribute('stroke')!)![1]), layer, w: i % 4 === 1 ? 1.9 : i % 2 ? 1.25 : 1 }));
    lines.push(...mine);
    th.querySelectorAll<HTMLElement>('.cm').forEach((s) => {
      const [, n, time, delay] = /c[dm](\d+) ([\d.]+)s linear -([\d.]+)s/.exec(s.getAttribute('style')!) ?? [];
      const line = mine[(Number(n) - layer) / 4];
      if (line) sparks.push({ line, time: Number(time), delay: Number(delay) });
    });
  }));
  lines.sort((a, b) => a.w - b.w); // thick ones on top
  return { lines, sparks: sparks.map((s) => ({ ...s, line: lines.indexOf(s.line) })) };
}

export function threads() {
  const hero = document.querySelector<HTMLElement>('.hero'), boxes = [...document.querySelectorAll<HTMLElement>('.sc .tw7')];
  if (!hero || !boxes.length || !('transferControlToOffscreen' in HTMLCanvasElement.prototype)) return;
  const running = new Map<HTMLElement, Worker>(); // one for computers, one for phones, made when first seen

  const start = async (box: HTMLElement) => {
    const worker = new Worker(THREADS_WORKER);
    running.set(box, worker);
    const data = await read(box).catch(() => null); // without it the pictures simply stay
    if (!data) return worker.terminate();
    const canvas = box.appendChild(document.createElement('canvas'));
    const send = (m: ToWorker, move: Transferable[] = []) => worker.postMessage(m, move);
    const stop = () => { box.classList.remove('hd'); canvas.remove(); watch.disconnect(); worker.terminate(); };
    const size = (e?: ResizeObserverEntry) => {
      const r = box.getBoundingClientRect(), w = r.width * devicePixelRatio, h = r.height * devicePixelRatio, exact = e?.devicePixelContentBoxSize?.[0];
      const use = exact && Math.abs(exact.inlineSize - w) < 3;
      return { w: use ? exact.inlineSize : w, h: use ? exact.blockSize : h, width: box.offsetWidth };
    };
    worker.onmessage = ({ data: m }) => (m === 'slow' ? stop() : box.classList.add('hd'));
    worker.onerror = stop;
    const off = canvas.transferControlToOffscreen();
    send({ ...size(), canvas: off, ...data, down: box.classList.contains('mo'), still: matchMedia('(prefers-reduced-motion:reduce)').matches }, [off]);
    const watch = new ResizeObserver(([e]) => { if (box.offsetWidth) send(size(e)); });
    try { watch.observe(canvas, { box: 'device-pixel-content-box' }); } catch { watch.observe(canvas); }
    const rest = () => send({ rest: hero.classList.contains('off') || document.hidden || !box.offsetWidth });
    new MutationObserver(rest).observe(hero, { attributeFilter: ['class'] });
    document.addEventListener('visibilitychange', rest);
    addEventListener('resize', rest);
    rest();
  };

  const choose = () => { const box = boxes.find((b) => b.offsetWidth > 0); if (box && !running.has(box)) void start(box); };
  choose();
  addEventListener('resize', choose);
}
