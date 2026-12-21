# Handoff

Branch: `rebrand-dina-dynamics` (never merged to `main`; production is untouched).

## Shareable preview

**https://rebrand-dina-dynamics--dinadynamics.netlify.app**

Non-production branch deploy. Unlisted, not password protected, and sends `X-Robots-Tag: noindex`. Each push to the branch should rebuild it. If not, check Deploys in Netlify, or deploy manually:

```
CONTEXT=branch-deploy node scripts/build-public.mjs
npx netlify-cli deploy --dir dist --alias rebrand-dina-dynamics     # no --prod, ever
```

## Before merging to main

`netlify.toml` publishes `dist/` (built by `scripts/build-public.mjs`) instead of the repository root. Merging changes how production is built. Do it only deliberately, after review, and confirm the deploy log shows the build audit passing. The public URLs also change: Development, Market and Technology are gone, and Capabilities (`/capabilities`) is new; `/applications` redirects to it.

## What is public

The GitHub repository is **public**, so everything tracked in Git is world-readable. Tracked render assets are limited to the approved web set in `assets/dd/`. `assets/DinaDynamics_Renders/` is git-ignored and must stay that way. Older files unrelated to this work (`design-playground/`, `*-old.html`, `.github/copilot-instructions.md`, a personal email in `contact-old.html`, and `archive/legacy-pages/`) are tracked but not deployed. Consider removing or relocating them.

## Open items for review

1. **Capabilities page copy.** Every figure is footnoted (four sources). Have someone re-read the sources before launch. The armed concept image is shown by explicit approval; confirm it should be public.
2. **Hero footage.** Pexels free-licence clip (see `HOMEPAGE-NOTES.md`). A bespoke or licensed sea clip can replace it via `js/media.config.js`.
3. **Contact form.** It composes a `mailto:` message. The earlier Formspree form had a placeholder ID and never worked. Swap in a hosted endpoint when ready (`js/contact.js`).
4. **Team page.** It uses only verified copy (no names, credentials or partners). Portraits exist in `assets/` but are not used until approved names and roles are supplied.
5. **Renders.** No portrait armed render exists, and the homepage reveal still is older than the new Blender set.
6. Test on real devices (mobile Safari, mid-range Android). Only desktop and emulated mobile Chrome were used.
