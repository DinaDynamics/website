// Capabilities page: configuration selector over locked-camera renders, sun sparkle on the water,
// and native-sticky scroll scenes (cutaway, module wipe, parallax). No scroll hijacking: scroll
// position is read once per frame and written as CSS variables on the scene being driven.
import { reduced } from './site.js';
import { themeColors } from '../theme-config.js';
import { WATER_LIGHT } from './materials.config.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));

/* ——— 01 · configuration selector ——— */
const CONFIGS = {
    platform: { name: 'Common platform', detail: 'The shared core: hull, T-foil, sensor dome, satcom and an open mission bay.', tag: 'Concept visualization' },
    uav: { name: 'Aerial', detail: 'A VTOL UAV on the deck cradle.', tag: 'Concept visualization' },
    auv: { name: 'Underwater', detail: 'Two docked UUVs, outboard.', tag: 'Concept visualization' },
    multirole: { name: 'Multirole', detail: 'Aerial and underwater modules together: the full unarmed configuration.', tag: 'Concept visualization' },
    armed: { name: 'Armed · concept', detail: 'A concept study of an armed payload on the aerial module. Visualization only.', tag: 'Concept study only' }
};
const ORDER = Object.keys(CONFIGS);
const AUTO_ORDER = ORDER.slice(0, 4); // the armed study is only ever shown on request
const AUTO_MS = 6000;

const stage = $('[data-stage]');
const frames = $$('.frame', stage);
const buttons = $$('[data-select]', stage);
const callouts = $$('.callouts:not(.callouts--hydro) li', stage);
const readout = $('.cfg-readout', stage);
const readoutParts = { name: $('[data-readout-name]'), detail: $('[data-readout-detail]'), tag: $('[data-readout-tag]') };
let current = '';
let autoTimer = 0;
let manual = false;
let stageVisible = true;

function select(key, { auto = false } = {}) {
    if (key === current) return;
    const first = !current;
    current = key;
    stage.dataset.active = key;
    frames.forEach(frame => {
        const on = frame.dataset.cfg === key;
        frame.classList.toggle('is-on', on);
        frame.setAttribute('aria-hidden', String(!on));
    });
    buttons.forEach(button => {
        const on = button.dataset.select === key;
        button.setAttribute('aria-pressed', String(on));
        button.classList.remove('is-auto');
        if (on && auto) { void button.offsetWidth; button.classList.add('is-auto'); }
    });
    callouts.forEach(item => item.classList.toggle('is-on', item.dataset.for.split(' ').includes(key)));
    const apply = () => {
        const cfg = CONFIGS[key];
        readoutParts.name.textContent = cfg.name;
        readoutParts.detail.textContent = cfg.detail;
        readoutParts.tag.textContent = cfg.tag;
    };
    if (first || reduced) { apply(); return; }
    readout.classList.add('is-swapping');
    setTimeout(() => { apply(); readout.classList.remove('is-swapping'); }, 260);
}

function scheduleAuto() {
    clearTimeout(autoTimer);
    if (reduced || manual || !stageVisible || document.hidden) return;
    const button = buttons.find(b => b.dataset.select === current);
    stage.style.setProperty('--auto', `${AUTO_MS}ms`);
    button?.classList.remove('is-auto');
    void button?.offsetWidth;
    button?.classList.add('is-auto');
    autoTimer = setTimeout(() => {
        const next = AUTO_ORDER[(AUTO_ORDER.indexOf(current) + 1) % AUTO_ORDER.length];
        select(next, { auto: true });
        scheduleAuto();
    }, AUTO_MS);
}
const takeOver = () => { manual = true; clearTimeout(autoTimer); buttons.forEach(b => b.classList.remove('is-auto')); };

buttons.forEach(button => button.addEventListener('click', () => { takeOver(); select(button.dataset.select); }));
const stepBy = dir => { takeOver(); select(ORDER[(ORDER.indexOf(current) + dir + ORDER.length) % ORDER.length]); };
stage.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { stepBy(1); event.preventDefault(); }
    if (event.key === 'ArrowLeft') { stepBy(-1); event.preventDefault(); }
});

// swipe between configurations on touch; vertical movement still scrolls the page
let swipe = null;
stage.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') swipe = { x: event.clientX, y: event.clientY }; });
stage.addEventListener('pointerup', event => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) stepBy(dx < 0 ? 1 : -1);
});
stage.addEventListener('pointercancel', () => { swipe = null; });

select('platform', { auto: !reduced });
new IntersectionObserver(entries => {
    stageVisible = entries[0].isIntersecting;
    if (stageVisible) scheduleAuto(); else clearTimeout(autoTimer);
}, { threshold: 0.35 }).observe(stage);
document.addEventListener('visibilitychange', scheduleAuto);

// mouse parallax: the frames drift against the pointer, eased, written on the stage only
if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let running = false;
    const tick = () => {
        pointer.x += (pointer.tx - pointer.x) * 0.07;
        pointer.y += (pointer.ty - pointer.y) * 0.07;
        stage.style.setProperty('--mx', pointer.x.toFixed(4));
        stage.style.setProperty('--my', pointer.y.toFixed(4));
        if (Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.0008 && stageVisible) requestAnimationFrame(tick); else running = false;
    };
    stage.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        pointer.tx = event.clientX / innerWidth - 0.5;
        pointer.ty = event.clientY / innerHeight - 0.5;
        if (!running) { running = true; requestAnimationFrame(tick); }
    }, { passive: true });
}

/* ——— sun sparkle on the ocean frames ——— */
(async () => {
    const canvas = $('[data-sparkle]');
    if (!canvas) return;
    const { createFx } = await import('./fx.js');
    const portrait = matchMedia('(max-aspect-ratio: 1/1)');
    const small = matchMedia('(max-width: 900px)').matches;
    const fx = createFx(canvas, { colors: themeColors(), ...WATER_LIGHT.sparkle, maxDpr: 1, scale: small ? 0.7 : 0.9 });
    if (!fx) return;
    const source = new Image();
    const load = () => {
        const isPortrait = portrait.matches;
        source.onload = () => {
            fx.setSource(source);
            fx.setParams(isPortrait ? { horizon: 0.52, sun: [0.55, 1.2] } : { horizon: WATER_LIGHT.sparkle.horizon, sun: WATER_LIGHT.sparkle.sun });
            fx.render(true);
        };
        source.src = isPortrait ? 'assets/dd/capabilities/ocean_platform_portrait_720.webp' : 'assets/dd/capabilities/ocean_platform_1280.webp';
    };
    load();
    portrait.addEventListener('change', load);
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__ddSparkle = fx; // dev only: tune from the console
})();

/* ——— scroll scenes ——— */
const problem = $('.problem');
const pano = $('.solution-pano');
const hydro = $('.hydro');
const versa = $('[data-versa]');
const versaFrames = $$('.vf', versa);
const edge = $('.vf-edge', versa);
const stepItems = $$('[data-versa-steps] li', versa);

const drift = (el, strength) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    el.style.setProperty('--py', `${((r.top + r.height / 2 - innerHeight / 2) * -strength).toFixed(1)}px`);
};

function updateHydro() {
    const r = hydro.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = clamp(-r.top / (r.height - innerHeight));
    hydro.style.setProperty('--hs', (1 + 0.14 * ease(p)).toFixed(4));
    hydro.style.setProperty('--ho', smooth(0.22, 0.5, p).toFixed(3));
    hydro.classList.toggle('is-lit', p > 0.34);
}

let activeStep = -1;
function updateVersa() {
    const r = versa.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = clamp(-r.top / (r.height - innerHeight));
    const t = clamp((p - 0.05) / 0.9) * 3; // 0..3 across the three module changes
    let edgeAt = -1, shown = 0;
    versaFrames.forEach((frame, i) => {
        if (!i) return;
        const w = smooth(0.12, 0.88, t - (i - 1)); // each change holds briefly at both ends
        frame.style.setProperty('--cut', `${((1 - w) * 100).toFixed(2)}%`);
        if (w > 0.002 && w < 0.998) edgeAt = w;
        if (w >= 0.5) shown = i;
    });
    edge.style.setProperty('--edge-o', edgeAt < 0 ? 0 : 1);
    if (edgeAt >= 0) edge.style.setProperty('--edge', `${(edgeAt * 100).toFixed(2)}%`);
    if (shown !== activeStep) {
        activeStep = shown;
        stepItems.forEach((item, i) => item.classList.toggle('is-active', i === shown));
    }
}

if (!reduced) {
    let queued = false;
    const frame = () => {
        queued = false;
        drift(problem, 0.1);
        drift(pano, 0.05);
        updateHydro();
        updateVersa();
    };
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request);
    frame();
}
