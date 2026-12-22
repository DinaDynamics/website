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
    platform: { name: 'Common platform', detail: 'The shared core: hull, T-foil, sensor dome, satcom and an open mission bay for interchangeable payloads.', tag: 'Concept visualization' },
    aav: { name: 'AAV · Autonomous Aerial Vehicle', detail: 'A VTOL AAV on the deck cradle.', tag: 'Concept visualization' },
    auv: { name: 'AUV · Autonomous Underwater Vehicle', detail: 'Two docked AUVs, outboard.', tag: 'Concept visualization' },
    // No torpedo CAD or render exists: the proposal is stated in words and the common platform is shown, never a stand-in image.
    torpedo: { name: 'Torpedo payload · proposed', detail: 'A proposed payload category, distinct from the AUV. No CAD or render exists yet, so the common platform is shown.', tag: 'Proposed · not yet modelled', frame: 'platform' },
    multirole: { name: 'Multirole', detail: 'AAV and AUVs together: the full unarmed configuration.', tag: 'Concept visualization' },
    armed: { name: 'Armed AAV · concept', detail: 'A concept study of an armed payload on the AAV. Visualization only.', tag: 'Concept study only' }
};
const ORDER = Object.keys(CONFIGS);
const AUTO_ORDER = ['platform', 'aav', 'auv', 'multirole']; // the proposed and armed studies are only ever shown on request
const AUTO_MS = 6500;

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
    const frameKey = CONFIGS[key].frame || key;
    frames.forEach(frame => {
        const on = frame.dataset.cfg === frameKey;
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
const drift = (el, r, strength) => {
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    el.style.setProperty('--py', `${((r.top + r.height / 2 - innerHeight / 2) * -strength).toFixed(1)}px`);
};

function updateHydro(r) {
    if (r.bottom < 0 || r.top > innerHeight) return;
    const p = clamp(-r.top / (r.height - innerHeight));
    hydro.style.setProperty('--hs', (1 + 0.14 * ease(p)).toFixed(4));
    hydro.style.setProperty('--ho', smooth(0.22, 0.5, p).toFixed(3));
    hydro.classList.toggle('is-lit', p > 0.34);
}

if (!reduced) {
    let queued = false;
    const frame = () => {
        queued = false;
        const problemRect = problem.getBoundingClientRect();
        const panoRect = pano.getBoundingClientRect();
        const hydroRect = hydro.getBoundingClientRect();
        drift(problem, problemRect, 0.1);
        drift(pano, panoRect, 0.05);
        updateHydro(hydroRect);
    };
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request);
    frame();
}
