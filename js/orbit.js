// Scroll-scrubbed 360° vessel orbit drawn from pre-rendered WebP frames.
//
// Smoothness: the compressed frames are fetched progressively, but only a small window of frames around the
// current position is ever decoded, and decoding happens off the main thread (createImageBitmap). Drawing a
// decoded bitmap is cheap, whereas drawing an undecoded <img> decodes it synchronously on the main thread,
// which is what made fast scrolling stutter. The nearest decoded frames are cross-faded so the rotation stays
// continuous even while the sequence is still downloading.

export function createOrbit(canvas, { frames, path, onLoadProgress, windowAhead = 7, windowBehind = 4 }) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const blobs = new Array(frames).fill(null);
    const bitmaps = new Map();
    const decoding = new Set();
    let fetched = 0;
    let target = 0;
    let current = 0;
    let drawnKey = '';
    let w = 0, h = 0, dpr = 1;
    let started = false;
    let direction = 1;
    let lastMove = 0;
    const canBitmap = typeof createImageBitmap === 'function';

    const order = [];
    const seen = new Set();
    [[0, 1], [12, 12], [4, 4], [1, 1]].forEach(([start, step]) => {
        for (let i = start; i < frames; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    });

    const wrap = i => ((i % frames) + frames) % frames;

    async function fetchFrame(index) {
        try {
            const response = await fetch(path(index + 1));
            if (!response.ok) return;
            blobs[index] = await response.blob();
            fetched++;
            onLoadProgress?.(fetched / frames);
        } catch { /* a missing frame is covered by its neighbours */ }
    }

    async function decode(index) {
        if (bitmaps.has(index) || decoding.has(index) || !blobs[index]) return;
        decoding.add(index);
        try {
            // wide bitmaps are wasted on small screens
            const options = w && w < 900 ? { resizeWidth: 960, resizeQuality: 'medium' } : undefined;
            const bitmap = canBitmap ? await createImageBitmap(blobs[index], options) : await legacyImage(blobs[index]);
            bitmaps.set(index, bitmap);
            drawnKey = '';
        } catch { /* ignore */ }
        decoding.delete(index);
    }

    function legacyImage(blob) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = URL.createObjectURL(blob);
        });
    }

    // keep the decoded window around the playhead, in the direction of travel first
    function maintainWindow() {
        const centre = Math.round(current);
        const ahead = direction >= 0 ? windowAhead : windowBehind;
        const behind = direction >= 0 ? windowBehind : windowAhead;
        const wanted = new Set();
        for (let d = -behind; d <= ahead; d++) wanted.add(wrap(centre + d));
        wanted.forEach(i => decode(i));
        bitmaps.forEach((bitmap, i) => {
            if (!wanted.has(i)) { bitmap.close?.(); bitmaps.delete(i); }
        });
    }

    async function start(firstOnly = false) {
        if (started) return;
        started = true;
        await fetchFrame(order[0]);
        await decode(order[0]);
        draw(true);
        if (firstOnly) return;
        let cursor = 1;
        const worker = async () => {
            while (cursor < order.length) {
                await fetchFrame(order[cursor++]);
                maintainWindow();
            }
        };
        await Promise.all(Array.from({ length: 4 }, worker));
        maintainWindow();
    }

    function nearest(index) {
        for (let d = 0; d < frames; d++) {
            const a = bitmaps.get(wrap(index - d)), b = bitmaps.get(wrap(index + d));
            if (a) return a;
            if (b) return b;
        }
        return null;
    }

    // Landscape: cover-fit. Portrait: a wider crop so the whole vessel stays in frame, with the top and
    // bottom bands filled by a softened stretch of the frame's own edge rows (reads as sea haze).
    function paint(img, alpha) {
        const iw = img.width, ih = img.height;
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
        // while the scroll is moving, neighbouring frames are cross-faded; once it settles, snap to a single sharp frame
        const settled = performance.now() - lastMove > 140;
        const pos = wrap(settled ? Math.round(current) : current);
        const i0 = Math.floor(pos), f = pos - i0;
        const key = `${i0}:${Math.round(f * 12)}:${w}:${bitmaps.size}`;
        if (!force && key === drawnKey) return;
        drawnKey = key;
        const a = nearest(i0);
        if (!a) return;
        paint(a, 1);
        const b = bitmaps.get(wrap(i0 + 1));
        if (b && f > 0.03 && b !== a) paint(b, f);
    }

    function resize() {
        const r = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        w = Math.round(r.width * dpr); h = Math.round(r.height * dpr);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        ctx.imageSmoothingQuality = 'medium';
        draw(true);
    }
    new ResizeObserver(resize).observe(canvas);
    resize();

    return {
        canvas,
        start,
        // progress 0..1 maps to frame 0..frames (the last frame leads back into the first)
        setProgress(p) {
            const next = p * (frames - 1);
            if (next !== target) { direction = next > target ? 1 : -1; lastMove = performance.now(); }
            target = next;
        },
        tick(instant) {
            const before = current;
            current += (target - current) * (instant ? 1 : 0.22);
            if (Math.abs(target - current) < 0.002) current = target;
            if (current !== before) lastMove = performance.now();
            maintainWindow();
            draw(false);
        },
        get frame() { return current; },
        get loaded() { return fetched / frames; }
    };
}
