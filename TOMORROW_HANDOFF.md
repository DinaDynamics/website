# Tomorrow handoff

Status as of the end of the first cinematic-homepage session. Branch: `rebrand-dina-dynamics` (never merged to `main`, production untouched).

## Shareable preview

**https://rebrand-dina-dynamics--dinadynamics.netlify.app**

- Non-production Netlify deploy of the `rebrand-dina-dynamics` branch. Production (`dinadynamics.com`) still serves the previous `main` build.
- The URL is unlisted but not password protected (the current Netlify plan has no password option). Anyone with the link can open it. Previews send `X-Robots-Tag: noindex`.
- Branch deploys are now enabled for this branch (Netlify > Site configuration > Build & deploy > Branches: `main` + `rebrand-dina-dynamics`), so each push to the branch should rebuild this URL automatically. If a push does not update it, check Deploys in the Netlify dashboard, or redeploy manually:

```
CONTEXT=branch-deploy node scripts/build-public.mjs
npx netlify-cli deploy --dir dist --alias rebrand-dina-dynamics     # no --prod, ever
```

## Before merging to main (important)

`netlify.toml` on this branch changes the publish directory from the repo root to `dist/` (built by `scripts/build-public.mjs`). Merging to `main` therefore changes how production is built. Do this only deliberately, after review, and confirm the production deploy log shows the build audit passing.

## What is public

The GitHub repository `DinaDynamics/website` is **public**, so everything tracked in Git is world-readable, not just what Netlify publishes. Tracked render assets are limited to the approved web set in `assets/dd/`. `assets/DinaDynamics_Renders/` is git-ignored and must stay that way. Pre-existing tracked files unrelated to this work (e.g. `design-playground/`, `*-old.html`, `.github/copilot-instructions.md`, and a personal email address in `contact-old.html`) are in Git history and public but are not deployed; consider removing or relocating them.

## Security audit summary (Nov 29)

- Git: no CAD, Blender, EXR, STEP/F3D, `nodraco` GLB, 4K masters, raw frames, scripts, handoff notes, keys or `.env` files tracked. No private paths or weapon/CAD terms in tracked text or in binary asset metadata (GLB, WebP, MP4/WebM).
- Build: `scripts/build-public.mjs` uses an allowlist and fails on forbidden paths/extensions or files over 12 MB.
- Live preview: pages and assets return 200; internal paths (`/HOMEPAGE-NOTES.md`, `/scripts/`, `/design-playground/`, `/assets/DinaDynamics_Renders/`, `/_private_cad/`, `/.git/config`, `/netlify.toml`, old pages, broken reveal/macro videos) return 404.
- The GLB is the Draco-compressed, merged-by-material exterior (no weapons, no part structure). It is downloadable by anyone viewing the site.

## Open items

1. **Corrected videos (reveal + macro)**: copy into `assets/dd/video/`, fill `reveal.video` / `macro.video` in `js/media.config.js` (steps in `HOMEPAGE-NOTES.md`), rebuild, audit.
2. Vessel material in the 3D viewer is somewhat pale; hero sun glare is a deliberate blow-out and could use a grade check.
3. Other pages (technology, development, market, team, contact) still use the old stylesheet and are not luminous.
4. Logo is a temporary wordmark (`.brand-mark`, `.wordmark`).
5. Test on real devices (mobile Safari, mid-range Android) for frame rate and orbit memory; software rendering was the only environment used so far.
6. Unused approved stills are shipped (`assets/dd/img/`: extra product views, portraits, cutouts) for upcoming sections; prune if not used.
