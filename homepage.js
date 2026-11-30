import { applyTheme, themeColors } from './theme-config.js';
import { MEDIA } from './js/media.config.js';
import { createFx } from './js/fx.js';
import { createOrbit } from './js/orbit.js';

// Dev-only palette preview: http://localhost:8080/?theme=deep-atlantic (ignored on the public site).
const previewTheme = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('theme') : null;
applyTheme(previewTheme || document.documentElement.dataset.theme);

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = motionQuery.matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const root = document.documentElement;
if (reduced) root.classList.add('reduced');

/* ——— navigation, page wipe ——— */
const menuButton = $('.menu-toggle');
const menu = $('.site-nav');
menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
});
menu.addEventListener('click', event => { if (event.target.closest('a')) { menu.classList.remove('is-open'); menuButton.setAttribute('aria-expanded', 'false'); } });

if (!reduced) {
    if (sessionStorage.getItem('dd-wipe')) {
        sessionStorage.removeItem('dd-wipe');
        root.classList.add('is-entering');
        setTimeout(() => root.classList.remove('is-entering'), 900);
    }
    document.addEventListener('click', event => {
        const link = event.target.closest('a[href]');
        if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin || link.target === '_blank' || url.pathname === location.pathname) return;
        event.preventDefault();
        sessionStorage.setItem('dd-wipe', '1');
        root.classList.add('is-leaving');
        setTimeout(() => { location.href = url.href; }, 520);
    });
    window.addEventListener('pageshow', event => { if (event.persisted) root.classList.remove('is-leaving'); });
}

/* ——— glitter overlays ——— */
const colors = themeColors();
const FX = {
    wave: { preset: 'silver-mixed', density: 1, size: 1.35, intensity: 1.3, horizon: 0.57 },
    reveal: { preset: 'silver-mixed', density: 0.8, intensity: 1.1, horizon: 0.82 },
    orbit: { preset: 'silver-mixed', density: 1, size: 1.25, intensity: 1.3 },
    'viewer-sea': { preset: 'silver-fine', density: 0.7, intensity: 0.8, horizon: 0.82 },
    macro: { preset: 'silver-chunky', density: 0.35, intensity: 1.0 },
    'shard-b': { preset: 'cobalt-glitter', density: 0.5, intensity: 1.0 },
    'shard-c': { preset: 'silver-mixed', density: 0.5, intensity: 1.0 },
    'depth-surface': { preset: 'silver-chunky', density: 0.7, intensity: 1.2 },
    'depth-caustic': { sparkle: 0, caustic: 1, rays: 1, causticTop: 1 },
    closing: { preset: 'silver-mixed', density: 0.8, intensity: 1.15, horizon: 0.55 }
};
const fxs = {};
$$('canvas[data-fx]').forEach(canvas => {
    const key = canvas.dataset.fx;
    const fx = createFx(canvas, { ...FX[key], colors, stretchSource: key === 'orbit' });
    if (!fx) return;
    fxs[key] = fx;
    const source = canvas.parentElement.querySelector('img, video');
    if (source && key !== 'depth-surface' && key !== 'depth-caustic') {
        fx.setSource(source);
        if (source.tagName === 'IMG') source.addEventListener('load', () => fx.render(true));
    }
});

/* ——— orbit frames ——— */
const orbitCanvas = $('.orbit-canvas');
const orbit = createOrbit(orbitCanvas, { frames: MEDIA.orbit.frames, path: MEDIA.orbit.path });
if (fxs.orbit) fxs.orbit.setSource(orbit.thumb);
const startOrbit = () => orbit.start(reduced || navigator.connection?.saveData);
const whenIdle = cb => (window.requestIdleCallback ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 400));
if (document.readyState === 'complete') whenIdle(startOrbit); else window.addEventListener('load', () => whenIdle(startOrbit));

/* ——— corrected video slots (reveal, macro) ———
   Empty until MEDIA.<slot>.video is set in js/media.config.js; the still stays as the placeholder. */
function mountVideoSlot(name) {
    const config = MEDIA[name]?.video;
    const slot = $(`.video-slot[data-slot="${name}"]`);
    if (!config || !slot) return null;
    const video = document.createElement('video');
    Object.assign(video, { muted: true, playsInline: true, preload: 'auto', loop: false });
    if (config.poster) video.poster = config.poster;
    [['webm', 'video/webm'], ['mp4', 'video/mp4']].forEach(([ext, type]) => {
        if (!config[ext]) return;
        const source = document.createElement('source');
        source.src = config[ext]; source.type = type;
        video.append(source);
    });
    video.setAttribute('aria-hidden', 'true');
    slot.append(video);
    const scrub = config.mode === 'scrub';
    return {
        enter() { if (!scrub && !reduced) video.play().catch(() => {}); },
        leave() { video.pause(); video.currentTime = 0; },
        progress(p) { if (scrub && video.duration) video.currentTime = p * video.duration; }
    };
}
const revealVideo = mountVideoSlot('reveal');
const macroVideo = mountVideoSlot('macro');

/* ——— pointer-driven light and parallax ——— */
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
if (finePointer && !reduced) {
    window.addEventListener('pointermove', e => { pointer.tx = e.clientX / innerWidth - 0.5; pointer.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
}

if (reduced) {
    $$('.fx').forEach(c => c.dataset.static = '');
    window.addEventListener('load', () => { $$('canvas[data-fx]').forEach(c => fxs[c.dataset.fx]?.render(true)); });
    initViewer();
} else {
    gsap.registerPlugin(ScrollTrigger);
    initScenes();
}

function initScenes() {
    const openStage = $('.open-stage');
    const waveVideo = $('.wave-video');
    const sheenState = { v: 0.5 };

    /* intro */
    const intro = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.15 });
    intro.from('.hero-topline', { opacity: 0, y: -14, duration: 1.1 }, 0)
        .fromTo('.wm-line', { clipPath: 'inset(-20% 100% -20% -2%)' }, { clipPath: 'inset(-20% -6% -20% -2%)', duration: 1.6, ease: 'power4.inOut' }, 0.15)
        .from('.wordmark', { scale: 1.08, filter: 'blur(14px)', duration: 1.8 }, 0.1)
        .fromTo(sheenState, { v: 0 }, { v: 0.62, duration: 2.4, ease: 'power2.inOut' }, 0.2)
        .from('.wm-reflect', { opacity: 0, duration: 1.4 }, 0.9)
        .from('.hero-tagline', { opacity: 0, y: 18, duration: 1.2 }, 1.1)
        .from('.scroll-cue', { opacity: 0, duration: 1 }, 1.6)
        .from('.site-header > *', { opacity: 0, y: -12, duration: 1, stagger: 0.1 }, 0.6);

    /* shared ticker: pointer smoothing, sheen, reveal edge undulation, orbit frames */
    const edge = { p: 0 };
    const foam = $('.foam');
    const foamPaths = $$('.foam path');
    const revealLayer = $('.layer-reveal');
    const glare = $('.sun-glare');
    let openActive = true;
    const POINTS = 56;
    const edgeY = (x, p, t) => {
        const eased = p * p * (3 - 2 * p);
        const amp = 0.5 + 2.1 * Math.pow(Math.sin(Math.PI * clamp(p)), 0.7);
        return 112 - 126 * eased + amp * (Math.sin(x * 0.075 + t * 1.4) + 0.55 * Math.sin(x * 0.19 - t * 1.1) + 0.3 * Math.sin(x * 0.41 + t * 2.1));
    };
    function paintEdge(t) {
        if (edge.p <= 0.0005) { revealLayer.style.visibility = 'hidden'; foam.style.opacity = 0; return; }
        revealLayer.style.visibility = 'visible';
        if (edge.p >= 0.9995) { revealLayer.style.clipPath = 'none'; foam.style.opacity = 0; return; }
        const pts = [], d = [];
        for (let i = 0; i <= POINTS; i++) {
            const x = (i / POINTS) * 100, y = edgeY(x, edge.p, t);
            pts.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
            d.push(`${i ? 'L' : 'M'}${(x * 10).toFixed(1)} ${(y * 10).toFixed(1)}`);
        }
        revealLayer.style.clipPath = `polygon(${pts.join(',')},100% 100%,0 100%)`;
        foamPaths.forEach(path => path.setAttribute('d', d.join(' ')));
        foam.style.opacity = Math.min(1, Math.sin(Math.PI * edge.p) * 2.2);
    }

    const orbitState = { p: 0, active: false };
    gsap.ticker.add((time) => {
        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;
        root.style.setProperty('--mx', pointer.x.toFixed(4));
        root.style.setProperty('--my', pointer.y.toFixed(4));
        openStage.style.setProperty('--sheen', (sheenState.v + pointer.x * 0.5).toFixed(4));
        if (openActive) {
            paintEdge(time);
            glare.style.setProperty('--gx', `${62 + pointer.x * 30}%`);
            glare.style.setProperty('--gy', `${38 + pointer.y * 24}%`);
        }
        if (orbitState.active) orbit.tick();
    });

    /* scenes 01 + 02 */
    const openTl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
            id: 'open', trigger: '.open', start: 'top top', end: '+=460%', scrub: 0.9, pin: '.open-stage', anticipatePin: 1,
            onUpdate: self => {
                const covered = edge.p >= 0.999;
                openActive = true;
                if (covered && !waveVideo.paused) { waveVideo.pause(); fxs.wave?.setActive(false); }
                if (!covered && waveVideo.paused && self.isActive) waveVideo.play().catch(() => {});
                if (self.progress > 0.52 && !openStage.dataset.revealed) { openStage.dataset.revealed = '1'; revealVideo?.enter(); }
                if (self.progress < 0.3 && openStage.dataset.revealed) { delete openStage.dataset.revealed; revealVideo?.leave(); }
                revealVideo?.progress(clamp((self.progress - 0.4) / 0.5));
            }
        }
    });
    openTl
        .to('.hero-topline, .hero-tagline, .scroll-cue', { opacity: 0, y: -30, duration: 1, ease: 'power2.in' }, 0)
        .to('.wordmark', { scale: 1.9, opacity: 0, yPercent: -12, filter: 'blur(10px)', duration: 2.4, ease: 'power2.in' }, 0.1)
        .fromTo('.layer-wave .parallax', { '--s': 1 }, { '--s': 1.3, duration: 5.2 }, 0)
        .fromTo('.layer-reveal .parallax', { '--s': 1.35, '--tx': '0%' }, { '--s': 1.16, '--tx': '7.5%', duration: 5, ease: 'power2.out' }, 1.6)
        .to(edge, { p: 1, duration: 3.6, ease: 'power1.inOut' }, 1.5)
        .fromTo(glare, { opacity: 0 }, { opacity: 0.85, duration: 0.9, ease: 'power2.in' }, 3.6)
        .to(glare, { opacity: 0, duration: 1.4, ease: 'power2.out' }, 4.5)
        .set('.reveal-copy', { visibility: 'visible' }, 5.2)
        .from('.reveal-copy > *', { opacity: 0, y: 46, duration: 1.2, stagger: 0.18, ease: 'power3.out' }, 5.2)
        .fromTo('.layer-reveal .parallax', { '--ty': '0%' }, { '--ty': '-2.5%', duration: 4.4 }, 5.6)
        .to({}, { duration: 1.2 }, 8.8)
        .to('.reveal-copy', { opacity: 0, y: -30, duration: 0.8, ease: 'power2.in' }, 9.5)
        .to({}, { duration: 0.2 }, 10.3);

    /* scene 03 · scroll-controlled orbit */
    const chapters = $$('.chapter');
    const windows = [[0.2, 0.42], [0.42, 0.66], [0.66, 0.92]];
    const dialDeg = $('.dial-deg');
    const stage = $('.orbit-stage');
    const ghosts = $$('.ghost-type span');
    const orbitTitle = $('.orbit-title');
    ScrollTrigger.create({
        id: 'product', trigger: stage, start: 'top top', end: '+=560%', pin: true, anticipatePin: 1,
        onToggle: self => { orbitState.active = self.isActive; },
        onRefresh: self => { orbitState.active = self.isActive; },
        onUpdate: self => {
            const p = self.progress;
            orbit.setProgress(p);
            stage.style.setProperty('--orbit', p.toFixed(4));
            dialDeg.textContent = `${String(Math.round(p * (MEDIA.orbit.frames - 1) * MEDIA.orbit.degreesPerFrame)).padStart(3, '0')}°`;
            orbitTitle.style.opacity = 1 - smooth(0.06, 0.2, p);
            orbitTitle.style.transform = `translateY(${-p * 120}px)`;
            chapters.forEach((el, i) => {
                const [a, b] = windows[i];
                const o = smooth(a, a + 0.06, p) * (1 - smooth(b - 0.06, b, p));
                const dir = el.dataset.side === 'left' ? -1 : 1;
                el.style.opacity = o;
                el.style.transform = `translate3d(${(1 - smooth(a, a + 0.08, p)) * 50 * dir}px, ${(smooth(b - 0.06, b, p)) * -30}px, 0)`;
            });
            ghosts[0].style.transform = `translate3d(${(-p * 26 + 4)}vw,0,0)`;
            ghosts[1].style.transform = `translate3d(${(p * 22 - 8)}vw,0,0)`;
        }
    });
    ScrollTrigger.create({ trigger: stage, start: 'top bottom', end: 'bottom top', onToggle: self => { if (self.isActive) orbitState.active = true; } });
    orbit.tick(true);

    initViewer();

    /* scene 04 · macro */
    const mediaTl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { id: 'macro', trigger: '.macro-push', start: 'top top', end: '+=170%', scrub: 0.8, pin: true, anticipatePin: 1,
        onEnter: () => macroVideo?.enter(), onLeaveBack: () => macroVideo?.leave(), onUpdate: self => macroVideo?.progress(self.progress) } });
    mediaTl
        .fromTo('.macro-media', { scale: 1.0 }, { scale: 1.75 }, 0)
        .fromTo('.macro-title', { yPercent: 12, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.25, ease: 'power2.out' }, 0)
        .to('.macro-title', { yPercent: -18, opacity: 0, duration: 0.25, ease: 'power2.in' }, 0.75)
        .fromTo('.macro-cap', { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 0.2 }, 0.3)
        .to('.macro-cap', { opacity: 0, duration: 0.2 }, 0.8);

    const collage = $('.macro-collage');
    $$('[data-speed]', collage).forEach(el => {
        const speed = parseFloat(el.dataset.speed);
        gsap.fromTo(el, { y: () => -speed * innerHeight * 0.9 }, { y: () => speed * innerHeight * 0.9, ease: 'none', scrollTrigger: { trigger: collage, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
    });
    [['.shard-b .shard-img', 'polygon(0% 0%,0% 7%,0% 100%,0% 86%)', 'polygon(0% 0%,100% 7%,93% 100%,0% 86%)', 'top 82%', 'top 30%'],
     ['.shard-c .shard-img', 'polygon(100% 0%,100% 0%,100% 92%,100% 100%)', 'polygon(10% 0%,100% 0%,100% 92%,0% 100%)', 'top 88%', 'top 38%']].forEach(([sel, from, to, start, end]) => {
        const el = $(sel);
        gsap.fromTo(el, { clipPath: from }, { clipPath: to, ease: 'power2.inOut', scrollTrigger: { trigger: el, start, end, scrub: 0.6 } });
        gsap.fromTo($('img', el), { scale: 1.35 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('.strip').forEach(strip => gsap.from(strip, { opacity: 0, duration: 1, scrollTrigger: { trigger: strip, start: 'top 95%', toggleActions: 'play none none reverse' } }));

    /* scene 05 · through the surface */
    const depthStage = $('.depth-stage');
    const cam = $('.depth-cam');
    const WATERLINE = 0.452;
    const dm = { T: 0, S: 2, wl0: 0, H: 0 };
    function measureDepth() {
        const W = depthStage.clientWidth, H = depthStage.clientHeight;
        const aspect = W / H, imgAspect = 16 / 9;
        const imgH = aspect > imgAspect ? W / imgAspect : H;
        dm.H = H;
        dm.wl0 = (H - imgH) / 2 + WATERLINE * imgH;
        dm.T = dm.wl0 + 0.1 * H;
        dm.S = Math.max(2, H / (H - dm.T) + 0.06);
    }
    measureDepth();
    function applyDepth(p) {
        const e = p * p * (3 - 2 * p) * 0.35 + p * 0.65;
        const s = 1 + e * (dm.S - 1), t = e * dm.T;
        const wl = s * (dm.wl0 - t);
        cam.style.transform = `scale(${s.toFixed(4)}) translateY(${(-t).toFixed(2)}px)`;
        depthStage.style.setProperty('--wl', `${wl.toFixed(1)}px`);
        depthStage.style.setProperty('--band', (14 * (0.6 + 0.4 * Math.sin(Math.PI * clamp(p * 1.4)))).toFixed(2));
        depthStage.style.setProperty('--band-o', (clamp(wl / (dm.H * 0.12) + 0.3) * (wl < dm.H * 1.02 ? 1 : 0) * (1 - smooth(0.78, 0.96, p))).toFixed(3));
        depthStage.style.setProperty('--caustic', smooth(0.28, 0.85, p).toFixed(3));
        $('.depth-above').style.opacity = 1 - smooth(0.04, 0.34, p);
        $('.depth-above').style.transform = `translateY(${-p * 90}px)`;
        const below = $('.depth-below');
        const o = smooth(0.68, 0.92, p);
        below.style.visibility = o > 0 ? 'visible' : 'hidden';
        below.style.opacity = o;
        below.style.transform = `translateY(${(1 - o) * 40}px)`;
    }
    applyDepth(0);
    ScrollTrigger.create({ id: 'depth', trigger: depthStage, start: 'top top', end: '+=320%', pin: true, anticipatePin: 1, scrub: 0.6, onRefreshInit: measureDepth, onUpdate: self => applyDepth(self.progress) });

    /* closing */
    gsap.fromTo('.closing-vessel', { y: 140, rotate: -2.5 }, { y: -40, rotate: 1.5, ease: 'none', scrollTrigger: { trigger: '.closing', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.from('.closing-copy > *', { opacity: 0, y: 40, duration: 1, stagger: 0.12, ease: 'power3.out', scrollTrigger: { trigger: '.closing-copy', start: 'top 85%' } });

    /* scene rail */
    const railLinks = $$('[data-scene-link]');
    const openST = () => ScrollTrigger.getById('open');
    const targets = {
        wave: () => 0,
        reveal: () => { const st = openST(); return st.start + (st.end - st.start) * 0.58; },
        product: () => ScrollTrigger.getById('product').start,
        macro: () => ScrollTrigger.getById('macro').start,
        depth: () => ScrollTrigger.getById('depth').start
    };
    railLinks.forEach(link => link.addEventListener('click', e => { e.preventDefault(); window.scrollTo({ top: targets[link.dataset.sceneLink](), behavior: 'smooth' }); }));
    $('.scroll-cue').addEventListener('click', e => { e.preventDefault(); window.scrollTo({ top: targets.product(), behavior: 'smooth' }); });
    let currentScene = '';
    ScrollTrigger.create({
        start: 0, end: 'max',
        onUpdate: self => {
            const y = self.scroll();
            const st = openST();
            let key = 'wave';
            if (y > st.start + (st.end - st.start) * 0.3) key = 'reveal';
            if (y > ScrollTrigger.getById('product').start - innerHeight * 0.4) key = 'product';
            if (y > ScrollTrigger.getById('macro').start - innerHeight * 0.5) key = 'macro';
            if (y > ScrollTrigger.getById('depth').start - innerHeight * 0.5) key = 'depth';
            if (key !== currentScene) { currentScene = key; railLinks.forEach(l => l.classList.toggle('is-active', l.dataset.sceneLink === key)); }
            root.style.setProperty('--page-progress', self.progress.toFixed(3));
            root.style.setProperty('--rail-o', y > innerHeight * 0.5 ? 1 : 0);
        }
    });

    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    window.addEventListener('load', () => ScrollTrigger.refresh());
}

/* ——— interactive GLB, loaded when the section approaches ——— */
function initViewer() {
    const viewerEl = $('.viewer');
    const canvas = $('.viewer-canvas');
    const fallback = $('.viewer-fallback');
    let api = null;
    let loading = false;
    const fail = () => { canvas.hidden = true; fallback.hidden = false; };
    const load = async () => {
        if (loading) return;
        loading = true;
        try {
            const probe = document.createElement('canvas');
            if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL unavailable');
            const { createViewer } = await import('./js/viewer.js');
            api = await createViewer(canvas);
            api.setActive(visible);
            if (reduced) api.renderOnce();
        } catch (error) {
            console.warn('Interactive model unavailable, showing still:', error);
            fail();
        }
    };
    let visible = false;
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting; api?.setActive(visible); }, { rootMargin: '5% 0px' }).observe(viewerEl);
    new IntersectionObserver((entries, io) => { if (entries[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '120% 0px' }).observe(viewerEl);
}
