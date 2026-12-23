# Dina Dynamics website

Company site for Dina Dynamics (maritime robotics, autonomy, defense technology). Read `HOMEPAGE-NOTES.md` first: it holds the current structure, design direction, media rules and build steps. If this file and the notes disagree, the notes win.

## Brand

- The name comes from Dinah (Genesis 34, Parshas Vayishlach); the Hebrew root relates to judgment. Values: justice, strength, resolve, precision, protection.
- Metallic silver is always the primary color. Electric Cobalt is the current supporting palette and may change.
- Distinctive and high-end, not a generic startup or SaaS template. Real depth, sharp geometry, crisp edges.
- Typography is provisional until the team approves it.

## Content

- Never invent capabilities, customers, partnerships, certifications, test results or operational claims. Keep verified company copy, and mark missing facts with a clear placeholder.
- Messaging is confident, precise and technically grounded, even where the visuals are dramatic.

## Code

- Colors come only from `theme-config.js`, so the whole site can switch palettes in one place. CSS, SVG and WebGL all follow it. No public theme switcher unless requested.
- Keep the existing stack. Add a dependency only for a meaningful improvement.
- The site must work without WebGL, by keyboard, on phones, and with `prefers-reduced-motion`. Text meets WCAG AA contrast. No rapid flashing.
- Third-party assets: confirm the license allows commercial use, record the source, author and license, and store the file locally. Do not copy proprietary designs.
- Keep credentials and private configuration out of the repository.
- This is a shared repository: keep changes scoped, and don't overwrite teammates' work or make destructive changes.
