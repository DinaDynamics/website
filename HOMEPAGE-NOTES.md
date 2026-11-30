# Site implementation notes

Four public pages: **Home, Applications, Team, Contact**. The visual direction is *realistic sun sparkle*: sunlit water and polished metal, with no decorative glitter overlays. There is no build step for development.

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
| `pages.css` | Applications, Team and Contact layouts. |
| `js/site.js` | Palette, navigation, page transition, page labels, scroll reveals. Loaded by every page. |
| `js/site.config.js` | **Page names and file names.** Rename "Applications" here (see the comment in the file). |
| `js/media.config.js` | All homepage media: hero sea, reveal and macro videos, orbit frames, GLB. |
| `js/materials.config.js` | `WATER_LIGHT` (sun glint and caustic tuning) and `VESSEL_MATERIAL` (3D model). |
| `theme-config.js` | The five palettes (plus the earlier Chanukah Royal). Single source of truth for CSS and WebGL. |
| `archive/legacy-pages/` | Previous Development, Market, Technology, Team and Contact pages and the glitter-era homepage, CSS and shaders. Not built or published. |

## Homepage scenes

| Scene | What it does |
| --- | --- |
| 01 Sea | Daylight sea footage with natural sun glitter, stacked DINA / DYNAMICS wordmark (production structure), silver type. |
| 02 Reveal | A wavy mask rises and reveals the corrected reveal video (portrait screens keep the art-directed still). |
| 03 Vessel | Scroll-scrubbed 96-frame orbit (`js/orbit.js`). |
| 04 Model | Interactive GLB (`js/viewer.js`) with a plain-language intro, five view buttons and a drag hint. |
| 05 Depth | Dive through the waterline with soft caustics. |
| Closing | Approved product render with a link to Applications. |

The macro video and collage were removed (the clip has a baked-in star flare). Fewer, stronger scenes.

## Sun glitter

The hero sea is real footage, so the glitter is real. It is graded to cobalt in the file (`assets/dd/video/dd_sun_ocean_loop_*`). The optional synthetic glint overlay in `js/fx.js` is off (`WATER_LIGHT.glint.glint = 0`); only the underwater caustics use it now.

## Colour and type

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

`assets/DinaDynamics_Renders/` is git-ignored and must never be committed. The GLB is the Draco-compressed, merged-by-material exterior.

## Behaviour and performance

- Video, orbit, glints and the 3D viewer only run while on screen and while the tab is visible.
- Orbit frames load progressively after `load`; data-saver mode loads only the first frame.
- `prefers-reduced-motion`: no pinning or scrubbing, static compositions, no video, solid header, viewer rotates only when dragged.
- No WebGL: the glint overlay disappears and the viewer shows a still. All copy and navigation still work.

## Third-party code and assets

GSAP and ScrollTrigger (GSAP standard licence), Three.js r170 (MIT) and the Draco decoder (Apache-2.0) are vendored in `vendor/`. Syncopate and Manrope are SIL OFL fonts in `assets/fonts/`. Typography is provisional. Pexels licence terms are linked under Media.
