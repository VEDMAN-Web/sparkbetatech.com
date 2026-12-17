// Justified text without wide gaps. For every paragraph this picks the line breaks
// that keep the spaces even, using the word breaks prepared on the server (#hy).
const TEXT = '.lead,.m,.fq9 details p,.rt9 p,.rv blockquote,.do7 li>span,.why9 p';
const NB = ' ', SOFT = '­';
const source = new WeakMap<HTMLElement, string>();
type Best = { z: number; letter: number; space: number; f: number; next: number[]; worst: number };

function breaks() {
  const list = document.getElementById('hy')?.textContent ?? '';
  return new Map(list.split(' ').filter(Boolean).map((w) => [w.replace(/-/g, ''), w.split('-')]));
}

/** `topReady` is called once the texts at the top of the page have their final line breaks. */
export function fitText(root: HTMLElement, topReady: () => void) {
  const HY = breaks();
  const pen = document.createElement('canvas').getContext('2d')!;
  let width = 0;

  const look = (e: HTMLElement) => { const { textAlign, textAlignLast, paddingLeft, paddingRight, fontSize, fontWeight, fontFamily } = getComputedStyle(e); return { textAlign, textAlignLast, paddingLeft, paddingRight, fontSize, fontWeight, fontFamily }; };

  function fitOne(e: HTMLElement, room: number, css: ReturnType<typeof look>) {
    if (css.textAlign !== 'justify') return;
    const src = source.get(e) ?? e.textContent!.trim();
    source.set(e, src);
    const pad = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight), full = room - pad - 0.6, size = parseFloat(css.fontSize);
    if (full < 60) return;
    pen.font = `${css.fontWeight} ${size}px ${css.fontFamily}`;

    // Parts of words: [text, is this the end of the word]
    const part: [string, boolean][] = [];
    for (const w of src.split(/\s+/)) {
      const m = w.match(/^([^A-Za-z]*)([A-Za-z]+)(.*)$/), h = m && HY.get(m[2].toLowerCase());
      if (!m || !h) { part.push([w, true]); continue; }
      let a = 0;
      h.forEach((x, i) => { const t = m[2].slice(a, (a += x.length)), lastOne = i === h.length - 1; part.push([(i ? '' : m[1]) + t + (lastOne ? m[3] : ''), lastOne]); });
    }
    const gap = pen.measureText(' ').width, dash = pen.measureText('-').width, w = part.map((p) => pen.measureText(p[0]).width), n = part.length, lead = e.matches('.lead');
    const set = (t: string, letter: number, space: number, f = 1) => {
      e.style.maxWidth = f < 1 ? `${(full * f + pad + 0.6).toFixed(1)}px` : '';
      if (e.textContent !== t) e.textContent = t;
      e.style.letterSpacing = letter ? `${letter}em` : '';
      e.style.wordSpacing = space ? `${space}em` : '';
    };
    if (w.reduce((a, x, i) => a + x + (part[i][1] ? gap : 0), -gap) <= full) return set(src, 0, 0);

    let best: Best | null = null;
    for (const f of [1, 0.98, 0.96, 0.94, 0.92, 0.9, 0.88, 0.86, 0.84, 0.82, 0.8, 0.78]) {
      if (best && best.z < 0.55 + (1 - f) * 4) break;
      const W = full * f;
      for (const letter of [0, -0.005, 0.005, -0.01, 0.01]) for (const space of [0, -0.03]) {
        const sp = gap + (letter + space) * size;
        const cost = Array<number>(n + 1).fill(1e9), next = Array<number>(n + 1).fill(n), worst = Array<number>(n + 1).fill(0);
        cost[n] = 0;
        for (let i = n - 1; i >= 0; i--) {
          let used = 0, gaps = 0;
          for (let j = i; j < n; j++) {
            used += w[j] + letter * size * part[j][0].length;
            const end = part[j][1] ? 0 : dash;
            if (used + end > W) break;
            let k: number, stretch = 0;
            if (j === n - 1) k = used < W * 0.24 && i > 0 ? (W < 230 ? 0.45 : 1.3) : 0;
            else { stretch = gaps ? (W - used - end) / gaps / gap + (sp - gap) / gap : 9; k = 2.2 * Math.max(0, stretch) ** 3 + (part[j][1] ? 0 : lead ? 9 : 1.1); }
            if (k + cost[j + 1] < cost[i]) { cost[i] = k + cost[j + 1]; next[i] = j + 1; worst[i] = Math.max(stretch, worst[j + 1]); }
            if (part[j][1]) { used += sp; gaps++; }
          }
        }
        const z = cost[0] + Math.abs(letter) * 20 + Math.abs(space) * 2 + (1 - f) * (lead ? 3 : 4);
        if (!best || z < best.z) best = { z, letter, space, f, next, worst: worst[0] };
      }
    }
    if (!best || best.worst > 1.3) { e.style.textAlign = css.textAlignLast === 'center' ? 'center' : 'start'; return set(src, 0, 0); }
    let text = '', i = 0;
    while (i < n) {
      const j = best.next[i];
      for (let k = i; k < j; k++) text += part[k][0] + (k === j - 1 ? (j === n ? '' : part[k][1] ? ' ' : SOFT) : part[k][1] ? NB : '');
      i = j;
    }
    set(text, best.letter, best.space, best.f);
  }

  function run() {
    const list = [...root.querySelectorAll<HTMLElement>(TEXT)].filter((e) => !e.childElementCount);
    list.forEach((e) => { e.style.maxWidth = ''; e.style.textAlign = ''; });
    const sizes = list.map((e) => e.clientWidth), looks = list.map(look); // read everything first, then write
    // A few at a time, so a tap or scroll never waits for this.
    let i = 0;
    const top = list.filter((e) => e.closest('.hero,.h9')).length;
    const slice = () => { const t = performance.now(); while (i < list.length && performance.now() - t < 12) fitOne(list[i], sizes[i], looks[i++]); if (i >= top) topReady(); if (i < list.length) setTimeout(slice); };
    slice();
  }
  document.fonts.ready.then(() => {
    width = root.clientWidth;
    run();
    let frame = 0;
    new ResizeObserver(() => { if (root.clientWidth === width) return; width = root.clientWidth; cancelAnimationFrame(frame); frame = requestAnimationFrame(run); }).observe(root);
  });
}
