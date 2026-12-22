# Site implementation notes

Four public pages: **Home, Capabilities, Team, Contact**. The visual direction is *realistic sun sparkle*: sunlit water and polished metal, with no decorative glitter overlays. There is no build step for development.

## Run locally

```
python3 -m http.server 8080      # from the repository root, then open http://localhost:8080
```

Use a server that disables caching while editing JS modules.

## Structure

| File | Purpose |
| --- | --- |
| `site.css` | Tokens, type, header, footer, buttons. Loaded by every page. |
| `homepage.css`, `homepage.js` | Homepage scenes (pinned, scroll-driven). |
| `capabilities.html`, `capabilities.css`, `js/capabilities.js` | Capabilities page (see below). `/applications` redirects here (`netlify.toml`). |
| `pages.css` | Shared section pieces, Team and Contact layouts. |
| `js/site.js` | Palette, navigation, page transition, page labels, scroll reveals. Loaded by every page. |
| `js/site.config.js` | **Page names and file names.** Rename a page here (see the comment in the file). |
| `js/media.config.js` | All homepage media: hero sea, reveal and macro videos, orbit frames, GLB. |
| `js/materials.config.js` | `WATER_LIGHT` (caustics and the Capabilities `sparkle` preset) and `VESSEL_MATERIAL` (3D model). |
| `theme-config.js` | The five palettes (plus the earlier Chanukah Royal). Single source of truth for CSS and WebGL. |
| `archive/legacy-pages/` | Previous Development, Market, Technology, Team and Contact pages and the glitter-era homepage, CSS and shaders. Not built or published. |

## Homepage scenes

| Scene | What it does |
| --- | --- |
| 01 Sea | Daylight sea footage with natural sun glitter, stacked DINA / DYNAMICS wordmark (production structure), silver type. |
| 02 Reveal | A wavy mask rises and reveals the corrected reveal video (portrait screens keep the art-directed still). |
| 03 Vessel | Scroll-scrubbed 96-frame orbit (`js/orbit.js`). |
| 04 Waterline | Dive through the waterline with soft caustics. |
| Closing | Formation render of three WaveShift configurations with a link to Capabilities. |

The macro video and collage were removed (the clip has a baked-in star flare). Fewer, stronger scenes.

The orbit (`js/orbit.js`) starts loading as the vessel section approaches, fetching sparse frames first and decoding a small, bounded window around the scroll position. It follows native scroll directly and snaps to a single sharp frame when scrolling settles; missing frames temporarily use the nearest decoded image. The opening and closing scroll animations also follow scroll directly, without added scrub inertia. Pointer variables are scoped to the hero stage, and the reveal edge repaints only while it moves.

## Capabilities page

"One Platform. Multiple Missions." Sections: configuration selector (ocean renders, locked camera, six payload concepts), The Maritime Problem (three cited statements, each with a design response), Our Proposed Solution (WaveShift and hydrodynamics), a closing note. Plain sticky positioning drives the cutaway; there is no scroll hijacking. Terminology: AAV (Autonomous Aerial Vehicle) and AUV (Autonomous Underwater Vehicle). The Torpedo payload is a *proposed* category with no CAD or render, so selecting it shows the common platform with an explicit "not yet modelled" label; it is never illustrated with AUV imagery.

- Render sources: `assets/Capabilities/` is the full local render collection and is **git-ignored and never deployed**. `python3 scripts/prepare-capabilities-assets.py` copies an explicit allowlist of web exports into `assets/dd/capabilities/` (about 3.4 MB). The armed concept (`ocean_armed_*`) is the approved image from `internal_review/`, re-encoded to WebP; no EXR, PNG master, Blender file or CAD is copied.
- Sun sparkle: `js/fx.js` with `WATER_LIGHT.sparkle`. The still render is treated as a height field, so glints sit on sun-facing wave slopes and each one flashes at its own seeded phase. A mask (`vessel_mask.webp`) keeps sparkle off the hull. Tune live on localhost with `window.__ddSparkle.setParams({ glint: 8 })`.
- The armed study is only shown on request (never in the auto-cycle), is labelled "concept", and on portrait screens is seated on the sea horizon because it only exists as a landscape render.
- Hull engraving: the CAD carries "WAVESHIFT" lettering, visible in the close ocean renders. It is preserved.

## Sun glitter

The hero sea is real footage, so the glitter is real. It is graded to cobalt in the file (`assets/dd/video/dd_sun_ocean_loop_*`). The optional synthetic glint overlay in `js/fx.js` is off (`WATER_LIGHT.glint.glint = 0`); only the underwater caustics use it now.

## Colour and type

Direction: bright Mediterranean daylight, rich cobalt water, premium neutral metal. Paper is warm sunlit stone (not icy blue-white), type on cobalt is warm white, the silver gradients are neutral grey with deep mid-tones for contrast, and a `--sun` amber accent replaces pale blue on small details. The renders' pale skies are graded to cobalt website-side (multiply gradients) and a soft-light sun grade is laid over them (`.sun-grade`, `.sunlight`). No frosted glass. Every homepage seam passes through the same cobalt field (`--enter`, `--veil`, `.open-dip`) so the scenes read as one presentation.

Earlier, cooler treatment: see commits `202464e` and `6799ffc`.


Bright daylight: pale sky-paper surfaces (`--paper`) and deep cobalt fields (`--cobalt-field`); no near-black navy. Scope a section with `.on-paper` or `.on-cobalt` and the type tokens re-point automatically (silver on cobalt, ink on paper). The header turns to a pale frosted bar after the hero. The wordmark (`.brand-mark`, `.hero-wordmark`) is a Helvetica Neue stack matching dinadynamics.com and is temporary. All values derive from `theme-config.js`; preview a palette on localhost with `?theme=deep-atlantic`.

## Media

- Videos are silent H.264 MP4 (fast-start) in `assets/dd/video/`, configured in `js/media.config.js`.
- `dd_sun_ocean_loop_*`: Pexels "Tranquil Blue Ocean Horizon on a Sunny Day" by Engin Akyurt (https://www.pexels.com/video/tranquil-blue-ocean-horizon-on-a-sunny-day-30672569/), a 14 s segment cross-faded into a seamless loop and graded toward cobalt. Pexels licence: free for commercial use, attribution not required (https://www.pexels.com/license/).
- `dd_vessel_reveal_*`: the corrected reveal video.
- Retired: the Blender wave loop, the macro video, and earlier stills with baked-in star flares. Local copies of the unused videos sit in `archive/unused-media/` (git-ignored).

## Public build and asset safety

Netlify publishes `dist/`, built by `scripts/build-public.mjs` from an explicit allowlist, then audited. The build fails on CAD, Blender, EXR, scripts, notes, markdown, archive files, `nodraco` models or any file over 12 MB.

```
node scripts/build-public.mjs            # build dist/ and audit it
node scripts/build-public.mjs --audit    # audit an existing dist/
```

`assets/DinaDynamics_Renders/` and `assets/Capabilities/` are git-ignored and must never be committed. The build also rejects any path containing `assets/Capabilities` or `internal_review`. The GLB is the Draco-compressed, merged-by-material exterior.

## Behaviour and performance

- Video, orbit, glints and the 3D viewer only run while on screen and while the tab is visible.
- Orbit frames load progressively near the vessel section; data-saver mode loads only the first frame.
- `prefers-reduced-motion`: no pinning or scrubbing, static compositions, no video, solid header, viewer rotates only when dragged.
- No WebGL: the glint overlay disappears and the viewer shows a still. All copy and navigation still work.

## Third-party code and assets

GSAP and ScrollTrigger (GSAP standard licence), Three.js r170 (MIT) and the are vendored in `vendor/`. Syncopate and Manrope are SIL OFL fonts in `assets/fonts/`. Typography is provisional. Pexels licence terms are linked under Media.
