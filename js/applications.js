// Applications page: section index highlighting and the common-platform hotspots.
const links = [...document.querySelectorAll('.page-index a')];
const sections = links.map(a => document.querySelector(a.getAttribute('href'))).filter(Boolean);
if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
            if (!e.isIntersecting) return;
            links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === `#${e.target.id}`));
        });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => io.observe(s));
}

// Generic, exterior-only descriptions of what is visible in the approved concept render.
const POINTS = {
    deck: ['Mission deck', 'Deck space intended to accept different mission packages. The part of the platform designed to change between configurations.'],
    sensor: ['Sensor payload', 'An integrated electro-optical sensor position. The platform is designed to support modular sensor integration.'],
    arch: ['Cross-arch', 'Structural arches that join the central hull to the side hulls in the trimaran layout.'],
    amas: ['Side hull', 'Trimaran side hulls, intended to provide lateral stability.'],
    foil: ['T-foil', 'A T-shaped hydrofoil, intended to reduce drag and power consumption at speed.']
};
const title = document.getElementById('hs-title');
const text = document.getElementById('hs-text');
const buttons = [...document.querySelectorAll('.hs')];
buttons.forEach(button => button.addEventListener('click', () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button && on)));
    const [t, d] = on ? POINTS[button.dataset.hs] : ['Explore the platform', 'Select a point on the vessel to see what it is for. Conceptual exterior only.'];
    title.textContent = t; text.textContent = d;
}));
