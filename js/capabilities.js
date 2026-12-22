// Capabilities page: the product showcase (independent of scrolling) and the native-sticky scroll scenes
// (cutaway, parallax). No scroll hijacking. In browsers with scroll-driven animations the scenes are driven by
// capabilities.css; this script only drives them in browsers without that support.
import { reduced } from './site.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const smooth = (a, b, v) => ease(clamp((v - a) / (b - a)));

/* ——— 01 · product showcase ——— */
// Each selection fades its render in on top of the previous one. The camera is locked across renders, so shared
// pixels never dim and only the modules appear to change. Layers stack, so rapid selections stay continuous.
const CONFIGS = {
    platform: { file: 'platform', detail: 'Hull, T-foil, sensor dome, satcom and an open mission bay.', alt: 'Concept rendering of the WaveShift base platform: hull, T-foil, sensor dome and an open mission bay' },
    aav: { file: 'uav', detail: 'A VTOL Autonomous Aerial Vehicle on the deck cradle.', alt: 'Concept rendering of WaveShift carrying a VTOL Autonomous Aerial Vehicle on the deck cradle' },
    auv: { file: 'auv', detail: 'Two docked Autonomous Underwater Vehicles, mounted outboard.', alt: 'Concept rendering of WaveShift with two docked Autonomous Underwater Vehicles' },
    multirole: { file: 'multirole', detail: 'Aerial and underwater vehicles on one hull.', alt: 'Concept rendering of the WaveShift multirole configuration with aerial and underwater vehicles' },
    armed: { file: 'armed', detail: 'A concept study of an armed payload on the AAV.', alt: 'Concept visualization of an armed payload on the WaveShift aerial vehicle' }
};
const KEYS = Object.keys(CONFIGS);
const FADE_MS = 500;

const showcase = $('.showcase');
const frames = $('[data-frames]', showcase);
const selector = $('.cfg', showcase);
const radios = $$('input', selector);
const indicator = $('.cfg-indicator', selector);
const detail = $('[data-detail]', showcase);
const sizes = frames.firstElementChild.sizes;
let selected = 'platform';
let ticket = 0;
frames.firstElementChild.dataset.config = selected;

function makeFrame(key) {
    const path = `assets/dd/graded/capabilities/studio_${CONFIGS[key].file}`;
    const img = new Image(2560, 1440);
    img.fetchPriority = 'low';
    img.sizes = sizes;
    img.srcset = `${path}_1280.webp 1280w, ${path}_2560.webp 2560w`;
    img.src = `${path}_1280.webp`;
    img.alt = CONFIGS[key].alt;
    img.dataset.config = key;
    return img;
}
// held for the life of the page so every render is already downloaded and decoded when chosen
const preloaded = KEYS.map(makeFrame);
preloaded.forEach(img => img.decode().catch(() => {}));

function placeIndicator() {
    const label = $('input:checked', selector).closest('label');
    indicator.style.setProperty('--x', `${label.offsetLeft}px`);
    indicator.style.setProperty('--s', label.offsetWidth / indicator.offsetWidth);
}

function syncControls(key) {
    selected = key;
    radios.forEach(radio => { radio.checked = radio.value === key; });
    placeIndicator();
    if (detail.textContent === CONFIGS[key].detail) return;
    detail.textContent = CONFIGS[key].detail;
    if (!reduced) detail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease' });
}

async function show(key) {
    if (key === selected) return;
    syncControls(key);
    const request = ++ticket;
    const layer = makeFrame(key);
    try {
        await layer.decode();
    } catch (error) {
        console.warn(`Configuration render "${key}" could not be loaded:`, error);
        if (request === ticket) syncControls(frames.lastElementChild.dataset.config);
        return;
    }
    if (request !== ticket) return;
    $$('img', frames).forEach(img => { img.alt = ''; });
    frames.append(layer);
    const prune = () => { while (layer.previousElementSibling) layer.previousElementSibling.remove(); };
    if (reduced) prune();
    else layer.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease-in-out' }).finished.then(prune, () => {});
}

radios.forEach(radio => radio.addEventListener('change', () => show(radio.value)));
placeIndicator();
requestAnimationFrame(() => selector.classList.add('is-ready'));
new ResizeObserver(placeIndicator).observe(selector);
document.fonts?.ready.then(placeIndicator);

// swipe between configurations on touch; vertical movement still scrolls the page
const photo = $('.showcase-photo', showcase);
let swipe = null;
photo.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') swipe = { x: event.clientX, y: event.clientY }; });
photo.addEventListener('pointerup', event => {
    if (!swipe) return;
    const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) show(KEYS[(KEYS.indexOf(selected) + (dx < 0 ? 1 : -1) + KEYS.length) % KEYS.length]);
});
photo.addEventListener('pointercancel', () => { swipe = null; });

/* ——— scroll scenes ———
   Where the browser supports scroll-driven animations, capabilities.css runs these effects itself and this
   script stays out of the way; otherwise it writes them once per frame, as before. */
const nativeTimelines = getComputedStyle(document.documentElement).getPropertyValue('--scroll-timelines').trim() === '1';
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
    // the three priorities light one after another as the camera descends, then hold
    [[0.12, 0.26], [0.34, 0.48], [0.56, 0.7]].forEach(([from, to], i) => hydro.style.setProperty(`--a${i + 1}`, smooth(from, to, p).toFixed(3)));
}

if (!reduced && !nativeTimelines) {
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
