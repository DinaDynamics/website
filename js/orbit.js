// Scroll-scrubbed 360° vessel orbit drawn from pre-rendered WebP frames.
// Frames load progressively (first, coarse keyframes, then the rest); the nearest loaded frames are
// cross-faded so the rotation stays smooth even while the sequence is still downloading.

export function createOrbit(canvas, { frames, path, onLoadProgress }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const images = new Array(frames).fill(null);
  let loaded = 0;
  let target = 0;
  let current = 0;
  let drawnKey = '';
  let w = 0, h = 0, dpr = 1;
  let active = false;
  // Small copy of the visible frame; the glitter overlay samples it to find sunlit areas cheaply.
  const thumb = document.createElement('canvas');
  const tctx = thumb.getContext('2d');
  thumb._ddVersion = 0;
  let started = false;

  const order = [];
  const seen = new Set();
  [[0, 1], [12, 12], [4, 4], [1, 1]].forEach(([start, step]) => {
    for (let i = start; i < frames; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
  });

  function load(index) {
    return new Promise(resolve => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { images[index] = img; loaded++; onLoadProgress?.(loaded / frames); resolve(); };
      img.onerror = () => resolve();
      img.src = path(index + 1);
    });
  }

  async function start(firstOnly = false) {
    if (started) return;
    started = true;
    await load(order[0]);
    draw(true);
    if (firstOnly) return;
    let cursor = 1;
    const worker = async () => { while (cursor < order.length) await load(order[cursor++]); };
    await Promise.all(Array.from({ length: 5 }, worker));
  }

  function nearest(index) {
    for (let d = 0; d < frames; d++) {
      const a = images[(index - d + frames) % frames], b = images[(index + d) % frames];
      if (a) return a;
      if (b) return b;
    }
    return null;
  }

  // Landscape: cover-fit. Portrait: a wider crop so the whole vessel stays in frame, with the top and
  // bottom bands filled by a softened stretch of the frame's own edge rows (reads as sea haze).
  function paint(img, alpha) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    ctx.globalAlpha = alpha;
    if (w >= h) {
      const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
      const s = Math.max((w / iw) * 2.1, w / iw), dw = iw * s, dh = ih * s, dy = (h - dh) / 2, dx = (w - dw) / 2;
      if (dy > 0) {
        ctx.filter = 'blur(14px)';
        ctx.drawImage(img, 0, 0, iw, 3, dx, -20, dw, dy + 22);
        ctx.drawImage(img, 0, ih - 3, iw, 3, dx, dy + dh - 2, dw, dy + 22);
        ctx.filter = 'none';
      }
      ctx.drawImage(img, dx, dy, dw, dh);
    }
    ctx.globalAlpha = 1;
  }

  function draw(force) {
    if (!w) return;
    const pos = ((current % frames) + frames) % frames;
    const i0 = Math.floor(pos), f = pos - i0;
    const key = `${i0}:${Math.round(f * 20)}:${w}:${loaded}`;
    if (!force && key === drawnKey) return;
    drawnKey = key;
    const a = nearest(i0);
    if (!a) return;
    paint(a, 1);
    const b = images[(i0 + 1) % frames];
    if (b && f > 0.02 && b !== a) paint(b, f);
    if (thumb.width !== 320 || thumb.height !== Math.round(320 * h / w)) { thumb.width = 320; thumb.height = Math.max(2, Math.round(320 * h / w)); }
    tctx.drawImage(canvas, 0, 0, thumb.width, thumb.height);
    thumb._ddVersion++;
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.round(r.width * dpr); h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.imageSmoothingQuality = 'high';
    draw(true);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    canvas,
    thumb,
    start,
    // progress 0..1 maps to frame 0..frames (the last frame leads back into the first)
    setProgress(p) { target = p * (frames - 1); },
    tick(instant) {
      current += (target - current) * (instant ? 1 : 0.16);
      if (Math.abs(target - current) < 0.002) current = target;
      draw(false);
    },
    get frame() { return current; },
    set active(v) { active = v; },
    get active() { return active; },
    get loaded() { return loaded / frames; }
  };
}
