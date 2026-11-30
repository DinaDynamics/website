# Homepage implementation notes

The homepage is one continuous cinematic sequence built from the approved renders (`assets/dd/`), GSAP ScrollTrigger, a small WebGL glitter overlay and a lazily loaded Three.js model viewer. There is no build step for development.

## Run locally

```
python3 -m http.server 8080      # from the repository root, then open http://localhost:8080
```

Use a server that disables caching while editing JS modules (browsers cache ES modules aggressively).

## Scenes

| Scene | Where | What it does |
| --- | --- | --- |
| 01 Wave + 02 Reveal | `.open` | One pinned stage. The sparkling wave video is covered by a rising wavy mask that reveals the vessel still, with a foam line and sun flare. |
| 03 Vessel | `.product` | Pinned, scroll-scrubbed 96-frame orbit (`js/orbit.js`), then an interactive GLB (`js/viewer.js`) on a sparkling sea. |
| 04 Macro | `.macro` | Pinned push-in on the sensor dome, then an overlapping collage with parallax and angular reveals. |
| 05 Depth | `.depth` | Pinned dive through the waterline: surface sparkle band, then caustics and light shafts below. |

Only verified company copy is used. Every scene is labelled as conceptual visualization, not demonstrated performance.

## Where to change things

| To change | Edit |
| --- | --- |
| Colour palette (all five themes) | `data-theme` on `<html>` in `index.html`; values live in `theme-config.js`. CSS tokens and WebGL colours both read from it. |
| Preview another palette locally | `http://localhost:8080/?theme=deep-atlantic` (works on localhost only, there is no public switcher). |
| Glitter density, chunky ratio, size, intensity | Presets in `js/materials.config.js`; per-canvas overrides in the `FX` table in `homepage.js`. |
| Real-time vessel material (flakes, sparkle, env) | `VESSEL_MATERIAL` in `js/materials.config.js`; shader patch in `js/viewer.js`. |
| Temporary wordmark | `.brand-mark` in the header and `.wordmark` in the hero (`index.html`). The logo is not final. |
| Orbit frame count / path | `MEDIA.orbit` in `js/media.config.js`. |

## Integrating the corrected reveal and macro videos

The two corrected videos are not in the repository yet. Scenes 02 and 04 currently use stills as placeholders.

1. Copy the approved MP4/WebM files into `assets/dd/video/`.
2. In `js/media.config.js`, replace `reveal: { video: null }` (and/or `macro`) with:

```js
reveal: { video: {
  webm: 'assets/dd/video/dd_vessel_reveal_1280x720.webm',
  mp4: 'assets/dd/video/dd_vessel_reveal_1280x720.mp4',
  poster: 'assets/dd/img/s2_reveal_1280.webp',
  mode: 'play'            // 'play' = starts when the scene arrives, 'scrub' = scroll-seeked
} }
```

3. Nothing else changes. The video mounts into the `.video-slot` above the still, which remains its poster and fallback. Run `node scripts/build-public.mjs` to confirm the build audit still passes.

## Public build and asset safety

Netlify publishes `dist/`, not the repository root. `scripts/build-public.mjs` copies an explicit allowlist (pages, CSS/JS, `js/`, `vendor/`, `assets/dd/`, `assets/fonts/`, plus legacy images that published pages actually reference), then **fails the build** if the output contains CAD, Blender, EXR, scripts, handoff notes, markdown, zip files, `nodraco` models, or any file over 12 MB.

```
node scripts/build-public.mjs            # build dist/ and audit it
node scripts/build-public.mjs --audit    # audit an existing dist/
```

- `assets/DinaDynamics_Renders/` is git-ignored. It holds internal working files and must never be committed.
- `assets/dd/` holds only the curated, optimized files copied from `DinaDynamics_Renders/public/`: WebP stills and cutouts, the hero wave loop, the 96 orbit frames, the Draco GLB and the sparkle mask. The 4K PNG masters and the `_nodraco` GLB are intentionally not included.
- The reveal and macro videos currently provided are known to be broken and are not copied.

## Behaviour and performance

- Pause/resume: the wave video, orbit, glitter canvases and the 3D viewer render only while on screen and while the tab is visible.
- Orbit frames load progressively (first frame, keyframes, then the rest) after the page's `load` event; data-saver mode loads only the first frame.
- `prefers-reduced-motion`: no pinning or scrubbing, static compositions, glitter drawn as a single still, viewer rotates only when dragged.
- No WebGL: the glitter overlays disappear and the model viewer falls back to a still cutout. All copy and navigation stay functional.
- Portrait screens use the art-directed portrait stills where available.

## Third-party code and assets

GSAP and ScrollTrigger (GSAP standard licence), Three.js r170 (MIT) and the Draco decoder (Apache-2.0) are vendored in `vendor/` so nothing is hot-linked. Syncopate and Manrope are SIL OFL fonts in `assets/fonts/`. Typography is provisional. Licence notes: `vendor/THIRD-PARTY.txt`.

Renders, textures and the GLB are original Dina Dynamics assets (see the render handoff). The other site pages still use the older stylesheet and have not been migrated to this visual system.
