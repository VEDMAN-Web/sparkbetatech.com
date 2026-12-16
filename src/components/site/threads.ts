// The threads behind the homepage logo, drawn on a canvas at the exact pixels of the screen.
// The page first shows them as pictures (public/img/threads). This takes over with the same
// shapes and the same movement, only sharper and brighter. It rests when nobody can see it.

type Line = { p: number[]; c: number; layer: number; w: number; phase: number };
type Spark = { line: Line; time: number; delay: number };
const INK = ['#1877FF', '#4B45F2', '#9A33F2', '#F02F87', '#FF7A12'];
const SWAY = [[13, 0, 1, 0.9, 1.06, -1.1], [15, 0, 1, 1.07, 0.91, 0.9], [17, 6, -1, 0.9, 1.06, -1.1], [14, 4, -1, 1.07, 0.91, 0.9]]; // seconds, start, direction, scale from, to, slant
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;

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
  const lines: Line[] = [], sparks: Spark[] = [];
  await Promise.all([...box.querySelectorAll<HTMLElement>('.th')].map(async (th, layer) => {
    const src = /url\("?(.*?)"?\)/.exec(getComputedStyle(th).getPropertyValue('--i'))![1];
    const svg = new DOMParser().parseFromString(await (await fetch(src)).text(), 'image/svg+xml');
    const [, , w, h] = svg.documentElement.getAttribute('viewBox')!.split(' ').map(Number);
    const mine = [...svg.querySelectorAll('path')].map((p, i) => ({ p: points(p.getAttribute('d')!, w, h), c: 'abcde'.indexOf(/#(\w)/.exec(p.getAttribute('stroke')!)![1]), layer, w: i % 4 === 1 ? 1.9 : i % 2 ? 1.25 : 1, phase: i * 1.7 + layer }));
    lines.push(...mine);
    th.querySelectorAll<HTMLElement>('.cm').forEach((s) => {
      const [, n, time, delay] = /c[dm](\d+) ([\d.]+)s linear -([\d.]+)s/.exec(s.getAttribute('style')!) ?? [];
      const line = mine[(Number(n) - layer) / 4];
      if (line) sparks.push({ line, time: Number(time), delay: Number(delay) });
    });
  }));
  return { lines: lines.sort((a, b) => a.w - b.w), sparks };
}

export function threads() {
  const hero = document.querySelector<HTMLElement>('.hero'), boxes = [...document.querySelectorAll<HTMLElement>('.sc .tw7')];
  if (!hero || !boxes.length) return;
  let stop = () => {};

  const start = async (box: HTMLElement) => {
    stop();
    let live = true;
    stop = () => { live = false; };
    const data = await read(box).catch(() => null); // without it the pictures simply stay
    if (!data || !live) return;
    const canvas = box.querySelector('canvas') ?? box.appendChild(document.createElement('canvas'));
    const g = canvas.getContext('2d');
    if (!g) return;
    const down = box.classList.contains('mo'); // on phones the threads run from top to bottom
    let W = 0, H = 0, px = 1, paint: CanvasGradient[] = [], glow: CanvasGradient[] = [];

    const fit = (w: number, h: number) => {
      const small = Math.min(1, Math.sqrt(6e6 / (w * h || 1)));
      W = canvas.width = Math.round(w * small); H = canvas.height = Math.round(h * small);
      px = (W / (box.offsetWidth || 1));
      const mix = (c: string, stops: [number, number][]) => {
        const f = g.createLinearGradient(0, 0, down ? 0 : W, down ? H : 0);
        stops.forEach(([at, a]) => f.addColorStop(at, c + Math.round(a * 255).toString(16).padStart(2, '0')));
        return f;
      };
      paint = INK.map((c) => mix(c, [[0, 0], [0.1, 0.42], [0.3, 0.62], [0.46, 0.85], [0.62, 0.95], [0.9, 0.85], [1, 0]]));
      glow = INK.map((c) => mix(c, [[0, 0], [0.2, 0.03], [0.5, 0.1], [0.85, 0.12], [1, 0]]));
    };
    const watch = new ResizeObserver(([e]) => {
      const exact = e.devicePixelContentBoxSize?.[0];
      const r = box.getBoundingClientRect();
      const w = r.width * devicePixelRatio, h = r.height * devicePixelRatio, use = exact && Math.abs(exact.inlineSize - w) < 3;
      fit(use ? exact.inlineSize : w, use ? exact.blockSize : h);
      if (calm.matches) draw(4);
    });
    try { watch.observe(canvas, { box: 'device-pixel-content-box' }); } catch { watch.observe(canvas); }

    // Each layer sways like a hanging cloth, and every thread has a small wave of its own.
    const q = new Float32Array(200);
    const bend = (l: Line, t: number) => {
      const [time, from, dir, a, b, slant] = SWAY[l.layer];
      const turn = (((t + from) / time) % 2 + 2) % 2, k = ease(dir > 0 ? (turn < 1 ? turn : 2 - turn) : (turn < 1 ? 1 - turn : turn - 1));
      const sy = a + (b - a) * k, lean = Math.tan(((slant - 2 * slant * k) * Math.PI) / 180) * (W / H);
      for (let i = 0; i < l.p.length; i += 2) {
        const x = l.p[i], y = l.p[i + 1], along = (down ? y : x) - 0.5, loose = Math.min(1, along * along * 9);
        const wave = Math.sin(along * 9 - t * 0.9 + l.phase) * 0.011 * loose;
        q[i] = (x + (down ? wave * 0.7 : 0)) * W;
        q[i + 1] = (0.5 + (y - 0.5) * sy + (x - 0.5) * lean + (down ? 0 : wave)) * H;
      }
      return l.p.length;
    };
    const at = (n: number, u: number): [number, number] => {
      const parts = (n / 2 - 1) / 3, s = Math.min(parts - 1, Math.max(0, Math.floor(u * parts))), t = Math.min(1, Math.max(0, u * parts - s)), m = 1 - t, i = s * 6;
      const f = (o: number) => m * m * m * q[i + o] + 3 * m * m * t * q[i + 2 + o] + 3 * m * t * t * q[i + 4 + o] + t * t * t * q[i + 6 + o];
      return [f(0), f(1)];
    };

    function draw(t: number) {
      if (!W || !g) return;
      g.clearRect(0, 0, W, H);
      g.lineCap = 'round';
      for (const l of data!.lines) {
        const n = bend(l, t);
        g.beginPath();
        g.moveTo(q[0], q[1]);
        for (let i = 2; i < n; i += 6) g.bezierCurveTo(q[i], q[i + 1], q[i + 2], q[i + 3], q[i + 4], q[i + 5]);
        if (!down && l.w > 1.5) { g.strokeStyle = glow[l.c]; g.lineWidth = 9 * px; g.stroke(); }
        g.strokeStyle = paint[l.c];
        g.lineWidth = Math.max(1, l.w * px * 1.1);
        g.stroke();
      }
      const far = (down ? 70 : 130) * px / (down ? H : W), steps = 14, dot = (down ? 4 : 5) * px;
      for (const s of data!.sparks) {
        const u = ((t + s.delay) / s.time) % 1, n = bend(s.line, t), show = Math.min(1, u / 0.12, (1 - u) / 0.1);
        g.strokeStyle = g.fillStyle = INK[s.line.c];
        let [x, y] = at(n, Math.max(0, u - far));
        for (let i = 1; i <= steps; i++) {
          const [a, b] = at(n, Math.max(0, u - far + (far * i) / steps));
          g.globalAlpha = show * (i / steps) ** 2;
          g.lineWidth = (0.8 + 2.6 * (i / steps)) * px;
          g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke();
          x = a; y = b;
        }
        const disc = (r: number, alpha: number) => { g.globalAlpha = show * alpha; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
        disc(dot * 2.5, 0.1); disc(dot * 1.75, 0.18); disc(dot, 1);
        g.fillStyle = '#fff'; disc(dot * 0.38, 0.95);
        g.globalAlpha = 1;
      }
    }

    let before = 0, clock = 4, cost = 0, pace = 16, half = false, skip = false;
    const tick = (now: number) => {
      if (!live) { watch.disconnect(); return; }
      requestAnimationFrame(tick);
      const gap = Math.min(100, now - before);
      if (hero.classList.contains('off') || document.hidden) { before = now; return; }
      if (half && (skip = !skip)) return; // every second frame on a slow computer
      before = now; clock += gap / 1000;
      const from = performance.now();
      draw(clock);
      cost = cost * 0.95 + (performance.now() - from) * 0.05;
      pace = pace * 0.97 + gap * 0.03;
      if (cost > 9 || pace > 26) half = true;
    };
    requestAnimationFrame((now) => {
      if (!W) { const r = box.getBoundingClientRect(); fit(r.width * devicePixelRatio, r.height * devicePixelRatio); }
      before = now; draw(clock);
      box.classList.add('hd');
      if (!calm.matches) requestAnimationFrame(tick);
    });
  };

  let shown: HTMLElement | undefined;
  const choose = () => { const box = boxes.find((b) => b.offsetWidth > 0); if (box && box !== shown) { shown = box; void start(box); } };
  choose();
  addEventListener('resize', choose);
}
