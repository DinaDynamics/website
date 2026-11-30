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
| 01 Sea | Real wave footage, graded to the palette, with sun glints (`js/fx.js`) and a warm sun haze. Silver wordmark. |
| 02 Reveal | A wavy mask rises and reveals the corrected reveal video (portrait screens keep the art-directed still). |
| 03 Vessel | Scroll-scrubbed 96-frame orbit (`js/orbit.js`), then the interactive GLB (`js/viewer.js`). |
| 04 Detail | Pinned scroll-scrubbed macro push-in video, then an overlapping collage. |
| 05 Depth | Dive through the waterline with caustics. |

## Sun glints (no particles)

`js/fx.js` reads the hero video as a height field. Local brightness gradients give a surface slope, and a pixel lights up only when that slope mirrors the sun toward the camera. The highlights therefore follow the real waves, sit on sun-facing slopes, streak horizontally, fade over foam and drift gently with the pointer. Tune in `WATER_LIGHT.glint`:

| Key | Effect |
| --- | --- |
| `glint` | Overall strength (set 0 to switch the effect off). |
| `tightness` | Higher gives smaller, sharper highlights. |
| `streak` | Horizontal stretch. |
| `slope` | How strongly brightness edges tilt the surface. |
| `foamMask` | How much the glints fade over white foam. |
| `sun` | Sun position in screen UV (`[0.7, 1.15]` is above the frame, to the right). |

On localhost, `window.__ddFx.wave.setParams({ glint: 2.5 })` tunes it live. The overlay renders at half resolution and only while on screen.

## Colour and type

Type is metallic silver (`--chrome`, `--text-primary`), with a cobalt gradient for emphasis (`--chrome-cobalt`). Navy is used on light sections. White appears only as a small specular highlight. All values derive from the palette tokens written by `theme-config.js`. Preview a palette on localhost with `?theme=deep-atlantic`. The wordmark is temporary: edit `.brand-mark` (header) and `.wordmark` (hero).

## Media

- Videos are silent 1280×720 H.264 MP4 (fast-start) in `assets/dd/video/`. They were re-encoded from the masters for the web; the masters stay in `assets/DinaDynamics_Renders/`.
- `dd_ocean_loop_*`: the wave footage already used on the current production site (`assets/ocean-wave.mp4`), re-encoded to about 5 MB.
- `dd_vessel_reveal_*`, `dd_macro_pushin_*`: the corrected videos. The macro clip has dense keyframes so it scrubs smoothly.
- The Blender wave loop and the older stills with baked-in star flares (`s1_wave`, `s2_reveal`, `s3_cutout_b`) are no longer used.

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

GSAP and ScrollTrigger (GSAP standard licence), Three.js r170 (MIT) and the Draco decoder (Apache-2.0) are vendored in `vendor/`. Syncopate and Manrope are SIL OFL fonts in `assets/fonts/`. Typography is provisional. The wave footage's original licence should be confirmed (see the handoff).
