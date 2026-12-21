// Behaviour shared by every page: palette, navigation, page transitions, page labels.
import { applyTheme } from '../theme-config.js';
import { PAGES } from './site.config.js';

// Dev-only palette preview: http://localhost:8080/?theme=deep-atlantic (ignored on the public site).
const previewTheme = ['localhost', '127.0.0.1'].includes(location.hostname) ? new URLSearchParams(location.search).get('theme') : null;
applyTheme(previewTheme || document.documentElement.dataset.theme);

const root = document.documentElement;
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) root.classList.add('reduced');

// page names and links come from js/site.config.js
Object.entries(PAGES).forEach(([key, page]) => {
    document.querySelectorAll(`[data-page="${key}"]`).forEach(el => {
        el.setAttribute('href', page.file);
        if (el.hasAttribute('data-label')) {
            const first = el.firstChild;
            const text = page.label + (el.children.length ? ' ' : '');
            first?.nodeType === 3 ? (first.nodeValue = text) : el.prepend(text);
        }
    });
});

const header = document.querySelector('.site-header');
const menuButton = document.querySelector('.menu-toggle');
const menu = document.querySelector('.site-nav');
menuButton?.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
});
menu?.addEventListener('click', event => { if (event.target.closest('a')) { menu.classList.remove('is-open'); menuButton.setAttribute('aria-expanded', 'false'); } });
addEventListener('keydown', event => { if (event.key === 'Escape' && menu?.classList.contains('is-open')) { menu.classList.remove('is-open'); menuButton.setAttribute('aria-expanded', 'false'); menuButton.focus(); } });

// Solid header once the page leaves the very top. The homepage keeps it transparent over its opening scenes
// (data-transparent-until="#product") so the sea and the reveal stay uncovered; reduced motion always gets the solid bar.
if (header && !(header.hasAttribute('data-clear') && !reduced)) {
    const until = header.dataset.transparentUntil && document.querySelector(header.dataset.transparentUntil);
    const update = () => {
        const solid = until && !reduced ? until.getBoundingClientRect().top < 80 : scrollY > 40;
        header.classList.toggle('is-solid', solid);
    };
    update();
    addEventListener('scroll', update, { passive: true });
}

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
    addEventListener('pageshow', event => { if (event.persisted) root.classList.remove('is-leaving'); });
}

// scroll reveals for inner pages: elements marked [data-reveal] fade up once
const revealEls = document.querySelectorAll('[data-reveal]');
if (reduced || !('IntersectionObserver' in window)) {
    revealEls.forEach(el => el.classList.add('is-in'));
} else {
    root.classList.add('has-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(el => io.observe(el));
}
