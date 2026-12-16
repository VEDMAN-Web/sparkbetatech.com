// Draws the homepage threads in the background, away from the page itself, so the page
// always reacts at once. Started by components/site/threads.ts.
import { INK, SWAY, type Line, type Spark, type ToWorker } from './threads-shared';

const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
const next = (run: (now: number) => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(run) : setTimeout(() => run(performance.now()), 16));
const page = self as unknown as { postMessage(m: 'shown' | 'slow'): void; close(): void };
let canvas: OffscreenCanvas, g: OffscreenCanvasRenderingContext2D, lines: (Line & { path?: Path2D })[] = [], sparks: Spark[] = [];
let down = false, still = false, rest = false, W = 0, H = 0, px = 1, paint: CanvasGradient[] = [], glow: CanvasGradient[] = [];

function fit(w: number, h: number, width: number) {
  const small = Math.min(1, Math.sqrt((down ? 1.1e6 : 6e6) / (w * h || 1)));
  W = canvas.width = Math.round(w * small); H = canvas.height = Math.round(h * small);
  px = W / (width || 1);
  const mix = (c: string, stops: [number, number][]) => {
    const f = g.createLinearGradient(0, 0, down ? 0 : W, down ? H : 0);
    stops.forEach(([at, a]) => f.addColorStop(at, c + Math.round(a * 255).toString(16).padStart(2, '0')));
    return f;
  };
  for (const l of lines) {
    const path = (l.path = new Path2D()), p = l.p;
    path.moveTo(p[0] * W, p[1] * H);
    for (let i = 2; i < p.length; i += 6) path.bezierCurveTo(p[i] * W, p[i + 1] * H, p[i + 2] * W, p[i + 3] * H, p[i + 4] * W, p[i + 5] * H);
  }
  paint = INK.map((c) => mix(c, [[0, 0], [0.1, 0.42], [0.3, 0.62], [0.46, 0.85], [0.62, 0.95], [0.9, 0.85], [1, 0]]));
  glow = INK.map((c) => mix(c, [[0, 0], [0.2, 0.03], [0.5, 0.1], [0.85, 0.12], [1, 0]]));
}

// Each layer sways like a hanging cloth. The lines are prepared once, a frame only tilts them.
const tilt = (layer: number, t: number) => {
  const [time, from, dir, a, b, slant] = SWAY[layer];
  const turn = (((t + from) / time) % 2 + 2) % 2, k = ease(dir > 0 ? (turn < 1 ? turn : 2 - turn) : (turn < 1 ? 1 - turn : turn - 1));
  const sy = a + (b - a) * k, lean = Math.tan(((slant - 2 * slant * k) * Math.PI) / 180);
  return [lean, sy, (H - H * sy - W * lean) / 2];
};
const at = (p: number[], u: number, [lean, sy, down]: number[]): [number, number] => {
  const parts = (p.length / 2 - 1) / 3, s = Math.min(parts - 1, Math.max(0, Math.floor(u * parts))), t = Math.min(1, Math.max(0, u * parts - s)), m = 1 - t, i = s * 6;
  const f = (o: number) => m * m * m * p[i + o] + 3 * m * m * t * p[i + 2 + o] + 3 * m * t * t * p[i + 4 + o] + t * t * t * p[i + 6 + o];
  const x = f(0) * W;
  return [x, f(1) * H * sy + x * lean + down];
};

function draw(t: number) {
  if (!W) return;
  const tilts = SWAY.map((_, i) => tilt(i, t));
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  for (const l of lines) {
    const [lean, sy, move] = tilts[l.layer];
    g.setTransform(1, lean, 0, sy, 0, move);
    if (!down && l.w > 1.5) { g.strokeStyle = glow[l.c]; g.lineWidth = 9 * px; g.stroke(l.path!); }
    g.strokeStyle = paint[l.c];
    g.lineWidth = Math.max(1, l.w * px * 1.1);
    g.stroke(l.path!);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const far = (down ? 70 : 130) * px / (down ? H : W), steps = down ? 8 : 14, dot = (down ? 4 : 5) * px;
  for (const s of sparks) {
    const u = ((t + s.delay) / s.time) % 1, p = lines[s.line].p, lie = tilts[lines[s.line].layer], show = Math.min(1, u / 0.12, (1 - u) / 0.1);
    g.strokeStyle = g.fillStyle = INK[lines[s.line].c];
    let [x, y] = at(p, Math.max(0, u - far), lie);
    for (let i = 1; i <= steps; i++) {
      const [a, b] = at(p, Math.max(0, u - far + (far * i) / steps), lie);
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

let before = 0, clock = 4, cost = 0, count = 0, half = false, skip = false;
function tick(now: number) {
  const gap = Math.min(100, now - before);
  if (rest) before = now;
  else if (!half || !(skip = !skip)) { // phones and slow computers draw every second frame
    before = now; clock += gap / 1000;
    const from = performance.now();
    draw(clock);
    cost += performance.now() - from;
    if (++count === 12) {
      // Far too slow for this device: the pictures, which cost nothing, take over again.
      if (cost / 12 > 45) { page.postMessage('slow'); page.close(); return; }
      if (cost / 12 > 8) half = true;
      cost = count = 0;
    }
  }
  if (rest) setTimeout(() => next(tick), 200); else next(tick);
}

onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if ('rest' in data) { rest = data.rest; return; }
  const first = 'canvas' in data;
  if (first) {
    canvas = data.canvas; g = canvas.getContext('2d')!;
    ({ lines, sparks, down, still } = data);
    half = down;
  }
  fit(data.w, data.h, data.width);
  draw(clock);
  if (first) { page.postMessage('shown'); if (!still) next((now) => { before = now; tick(now); }); }
};
