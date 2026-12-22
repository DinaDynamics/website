// Scroll-scrubbed 360° vessel orbit drawn from pre-rendered WebP frames.
//
// Compressed frames load progressively. A bounded window around the scroll position is decoded with
// createImageBitmap where available; nearest decoded frames cover gaps while downloads or decoding catch up.

export function createOrbit(canvas, { frames, path, onLoadProgress, windowAhead = 7, windowBehind = 4 }) {
    const ctx = canvas.getContext('2d', { alpha: false });
    canvas.style.visibility = 'hidden';
    const blobs = new Array(frames).fill(null);
    const bitmaps = new Map();
    const decoding = new Set();
    const failed = new Set();
    let wanted = new Set([0]);
    let fetched = 0;
    let current = 0;
    let drawnKey = '';
    let w = 0, h = 0, dpr = 1;
    let started = false;
    let direction = 1;
    let lastMove = 0;
    let settleTimer = 0;
    const canBitmap = typeof createImageBitmap === 'function';

    const order = [];
    const seen = new Set();
    [[0, 12], [0, 4], [0, 1]].forEach(([start, step]) => {
        for (let i = start; i < frames; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
    });

    const wrap = i => ((i % frames) + frames) % frames;

    async function fetchFrame(index) {
        try {
            const response = await fetch(path(index + 1));
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            blobs[index] = await response.blob();
            fetched++;
            onLoadProgress?.(fetched / frames);
        } catch (error) { console.warn(`Orbit frame ${index + 1} could not be loaded:`, error); }
    }

    async function decode(index) {
        if (bitmaps.has(index) || decoding.has(index) || failed.has(index) || !blobs[index]) return;
        decoding.add(index);
        try {
            // wide bitmaps are wasted on small screens
            const options = w && w < 900 ? { resizeWidth: 960, resizeQuality: 'medium' } : undefined;
            const bitmap = canBitmap ? await createImageBitmap(blobs[index], options) : await legacyImage(blobs[index]);
            if (wanted.has(index) || (index === 0 && !bitmaps.size)) {
                bitmaps.set(index, bitmap);
                drawnKey = '';
                draw(true);
            } else bitmap.close?.();
        } catch (error) {
            failed.add(index);
            console.warn(`Orbit frame ${index + 1} could not be decoded:`, error);
        }
        decoding.delete(index);
        maintainWindow();
    }

    function legacyImage(blob) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const url = URL.createObjectURL(blob);
            img.onload = async () => {
                try { if (img.decode) await img.decode(); resolve(img); }
                catch (error) { reject(error); }
                finally { URL.revokeObjectURL(url); }
            };
            img.onerror = error => { URL.revokeObjectURL(url); reject(error); };
            img.src = url;
        });
    }

    // keep the decoded window around the playhead, in the direction of travel first
    function maintainWindow() {
        const centre = Math.round(current);
        const ahead = windowAhead;
        const behind = windowBehind;
        const order = [wrap(centre)];
        for (let d = 1; d <= Math.max(ahead, behind); d++) {
            if (d <= ahead) order.push(wrap(centre + d * direction));
            if (d <= behind) order.push(wrap(centre - d * direction));
        }
        wanted = new Set(order);
        bitmaps.forEach((bitmap, i) => {
            if (!wanted.has(i) && bitmaps.size > 1) { bitmap.close?.(); bitmaps.delete(i); }
        });
        for (const i of order) {
            if (decoding.size >= 2) break;
            if (!bitmaps.has(i) && !decoding.has(i) && !failed.has(i) && blobs[i]) decode(i);
        }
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
    // bottom bands filled by the average tone of the frame's edge rows, feathered into the picture.
    const edge = document.createElement('canvas');
    edge.width = edge.height = 1;
    const edgeCtx = edge.getContext('2d', { willReadFrequently: true });
    // from: the screen edge · seam: where the frame starts · to: where the feather has fully cleared
    function band(img, sy, sx, sw, from, seam, to) {
        edgeCtx.drawImage(img, sx, sy, sw, 3, 0, 0, 1, 1);
        const [r, g, b] = edgeCtx.getImageData(0, 0, 1, 1).data;
        const fill = ctx.createLinearGradient(0, from, 0, to);
        fill.addColorStop(0, `rgb(${r} ${g} ${b})`);
        fill.addColorStop((seam - from) / (to - from), `rgb(${r} ${g} ${b})`);
        fill.addColorStop(1, `rgb(${r} ${g} ${b} / 0)`);
        ctx.fillStyle = fill;
        ctx.fillRect(0, Math.min(from, to), w, Math.abs(to - from));
    }
    function paint(img, alpha) {
        const iw = img.width, ih = img.height;
        ctx.globalAlpha = alpha;
        if (w >= h) {
            const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
            ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        } else {
            const s = Math.max((w / iw) * 2.1, w / iw), dw = iw * s, dh = ih * s, dy = (h - dh) / 2, dx = (w - dw) / 2;
            ctx.drawImage(img, dx, dy, dw, dh);
            if (dy > 0) {
                const feather = dh * 0.16;
                band(img, 0, -dx / s, w / s, 0, dy, dy + feather);
                band(img, ih - 3, -dx / s, w / s, h, dy + dh, dy + dh - feather);
            }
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
        canvas.style.visibility = 'visible';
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
            if (next === current) return;
            direction = next > current ? 1 : -1;
            current = next;
            lastMove = performance.now();
            maintainWindow();
            draw(false);
            clearTimeout(settleTimer);
            settleTimer = setTimeout(() => draw(false), 150);
        },
        get frame() { return current; },
        get loaded() { return fetched / frames; }
    };
}
