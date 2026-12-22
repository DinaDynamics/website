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
| `js/materials.config.js` | `WATER_LIGHT` (caustics, plus an unused `sparkle` preset) and `VESSEL_MATERIAL` (3D model). |
| `theme-config.js` | The five palettes (plus the earlier Chanukah Royal). Single source of truth for CSS and WebGL. |
| `archive/legacy-pages/` | Previous Development, Market, Technology, Team and Contact pages and the glitter-era homepage, CSS and shaders. Not built or published. |

## Homepage scenes

| Scene | What it does |
| --- | --- |
| 01 Hero | Daylight sea footage with natural sun glitter, stacked DINA / DYNAMICS wordmark, one line of disciplines, one line of purpose, one action. |
| 02 Reveal | A wavy mask rises and reveals the vessel video ("Introducing WaveShift."; portrait screens keep the art-directed still). |
| 03 Vessel | Scroll-scrubbed 96-frame orbit (`js/orbit.js`) with three chapters: Hydrodynamics, Propulsion, Autonomy. |
| 04 Waterline | Dive through the waterline with soft caustics. Imagery only, by design: it carries no text. |
| Closing | "American engineering." over the formation render, with a link to Capabilities. |

The copy is the founders' own wording (see the editorial brief). Do not add slogans or explanatory paragraphs; the imagery carries the story, and the site never names customers, countries, adversaries or conflicts.

The macro video and collage were removed (the clip has a baked-in star flare). Fewer, stronger scenes.

The orbit (`js/orbit.js`) starts loading as the vessel section approaches, fetching sparse frames first and decoding a small, bounded window around the scroll position. It follows native scroll directly and snaps to a single sharp frame when scrolling settles; missing frames temporarily use the nearest decoded image. The opening and closing scroll animations also follow scroll directly, without added scrub inertia. Pointer variables are scoped to the hero stage, and the reveal edge repaints only while it moves.

## Capabilities page

"One Platform. Multiple Missions." Sections: the product showcase, the maritime challenge ("The race for autonomy extends to sea."), WaveShift (the waterline cutaway, with the three engineering priorities lit in turn as the camera descends: `updateHydro` in `js/capabilities.js`), and a closing. Plain sticky positioning drives the cutaway; there is no scroll hijacking. Terminology: AAV (Autonomous Aerial Vehicle) and AUV (Autonomous Underwater Vehicle). Only configurations with matching imagery are offered, so there is no torpedo option.

- **Scroll-linked motion:** the fade-ins, the two parallax drifts and the cutaway (zoom, markers, priorities) are CSS scroll-driven animations in `capabilities.css` (`@supports (animation-timeline: view())`), so they are a pure function of scroll position and run off the main thread. Each mapping reproduces the old script's formula (verified within 0.03px). Browsers without support keep the script path in `js/capabilities.js`, which reads `--scroll-timelines` to know whether to run. If you change a drift strength or a cutaway range, change both. Because `overflow: hidden` would capture the timeline of its descendants, `.problem` and `.solution-top` use `overflow: clip` in the native path.
- **Disclosure and sources:** one discreet footer line states that WaveShift is under development and imagery represents design concepts. Do not repeat it per section. The only footnote is a University of Plymouth article (checked: it supports the unmanned-and-personnel claim); add a source only for a factual claim, and verify it.
- **Domestic manufacturing** is a company objective. Copy must say "building toward" or similar, never that production exists.
- **United States mark:** the footer pairs a one-ink national flag (`assets/dd/img/flag-us.svg`, drawn to the proportions of Executive Order 10834: 13 stripes, 7-stripe canton, 50 stars) with "United States". It inherits the footer's ink, so it never introduces a new colour.
- **Product showcase:** five studio renders from one locked camera (`CONFIGS` in `js/capabilities.js`; `aav` uses the `studio_uav_*` files). Choosing one fades it in over the previous render (500 ms), so unchanged pixels never move. It does not respond to scrolling or cycle on its own. Keyboard: native radio buttons (arrow keys). Touch: swipe the render. Reduced motion swaps instantly.
- **Adding a configuration:** it needs a render from the same camera and lighting, an entry in `CONFIGS`, a radio button in `capabilities.html`, and a source line in the script below.
- Render sources: `assets/Capabilities/` is the full local render collection and is **git-ignored and never deployed**. `python3 scripts/prepare-capabilities-assets.py` publishes an explicit allowlist into `assets/dd/capabilities/`. The only file taken from `internal_review/` is the approved armed studio concept (`studio_armed_*`); no EXR, PNG master, Blender file or CAD is copied.
- The stacked (tablet portrait and phone) layout crops the same landscape frames to the vessel. Its `--studio-*` background colours are sampled from the render backdrop, so re-sample them if the studio is re-rendered.
- Hull engraving: the CAD carries "WAVESHIFT" lettering. It is preserved.

## Sun glitter

The hero sea is real footage, so the glitter is real. It is graded to cobalt in the file (`assets/dd/video/dd_sun_ocean_loop_*`). The optional synthetic glint overlay in `js/fx.js` is off (`WATER_LIGHT.glint.glint = 0`); only the underwater caustics use it now.

## Colour and type

Direction: brilliant Mediterranean daylight, saturated cobalt water and neutral polished aluminium. Paper, sunlight and silver use neutral whites and greys rather than beige or amber; the five palettes continue to drive the ocean fields and accents. The renders' pale skies are graded to cobalt website-side, with a neutral soft-light daylight grade (`.sun-grade`, `.sunlight`). Every homepage seam passes through the same cobalt field (`--enter`, `--veil`, `.open-dip`) so the scenes read as one presentation.

Earlier, cooler treatment: see commits `202464e` and `6799ffc`.


Bright daylight: neutral paper surfaces (`--paper`) and deep cobalt fields (`--cobalt-field`). Scope a section with `.on-paper` or `.on-cobalt` and the type tokens re-point automatically (silver on cobalt, ink on paper). The header turns to a pale solid bar after the hero. The wordmark (`.brand-mark`, `.hero-wordmark`) is a Helvetica Neue stack matching dinadynamics.com and is temporary. Palette values derive from `theme-config.js`; preview a palette on localhost with `?theme=deep-atlantic`.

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
