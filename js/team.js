import './site.js';

// Move the reflection on the silver, keeping the photography still.
const pointer = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
for (const portrait of document.querySelectorAll('.portrait')) {
    portrait.addEventListener('pointermove', event => {
        if (!pointer.matches) return;
        const bounds = portrait.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width;
        const y = (event.clientY - bounds.top) / bounds.height;
        portrait.style.setProperty('--shine', (x * 70 + y * 30) + '%');
    });
    portrait.addEventListener('pointerleave', () => portrait.style.removeProperty('--shine'));
}
