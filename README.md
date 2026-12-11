# The Engineer's World — Yash Kumar Gola

A portfolio that exists **inside** a procedurally generated architectural city
at night: moonlight, stars and drifting clouds, lit windows, streetlights,
traffic and red beacons on the tallest roofs, with every section standing
beside the road as a lit billboard.
Scrolling drives a camera down one continuous road; each part of the portfolio
is a physical installation standing beside that road. Installations appear in
the distance, are read in place, then pass behind the visitor.

```
npm install
npm run dev          # http://localhost:3000
npm run verify       # typecheck + lint + unit tests + production build
```

No 3D models, textures or paid assets are needed. Everything is generated in
code from a fresh install.

## The city and its fallback

The site is the 3D city: a persistent WebGL scene whose content is real HTML
placed in world space with `CSS3DRenderer`. There is no view toggle.

The same content is also server-rendered as plain sections
(`src/components/sections/`). They are hidden while the city runs and serve
crawlers, and they are shown only when the city cannot run (no WebGL 2, a lost
graphics context, or a failed load), with a visible notice explaining why.
Motion follows the system "reduce motion" setting.

## Type

One family everywhere: **Satoshi** (`src/app/fonts/Satoshi-Variable.woff2`,
exposed as `--font-sans` and `$font` in SCSS). Titles, body text, labels, the
canvas-drawn district banners and the extruded 3D name
(`public/fonts/satoshi-title.json`, from `scripts/build-title-font.mjs`) all
use it.

## Music

A looping lo-fi track (`public/audio/lofi.mp3`) plays softly in the
background and is **on by default**. It tries to start as soon as the page
loads; browsers that block autoplay start it at the visitor's first click, tap
or key press instead, fading in. The **Music** button in the masthead shows
"on" until the visitor turns it off, and the choice is kept in `localStorage`
(`ykg:prefs:v3`). It pauses while the tab is hidden.

To serve the file from object storage instead (for example a Cloudflare R2
bucket with public access), upload `lofi.mp3` there and set
`NEXT_PUBLIC_MUSIC_URL` to its public URL in the deployment's environment
variables, then rebuild. Plain playback needs no CORS rules.

## How it works

```
src/data/chapters.ts        ← the spatial map: 9 districts, 15 installations, each at
                              a distance `s` along the road, a side and a lateral offset
src/experience/layout.ts    ← the road spline (one CatmullRom curve, metres)
src/experience/city/        ← procedural architecture
  CityBuilder.ts              merges pieces into road-ordered chunks; records occluders,
                              footprints (contact shadows) and exclusion zones
  archetypes.ts               office, stepped tower, perimeter block (flat/pitched),
                              low-rise with hip/gable roofs, terraced slab, tower
  CityPlanner.ts              seeded parcels in rows along both sides, by district
  Landmarks.ts                gate plaza, skybridge, campus, HQ, labs, infrastructure,
                              Atlas lab, archive, pavilions, computing centre, terrace
  sculptures.ts               knowledge-graph space frame, bar-chart monoliths, terrace
                              paving and lanterns (merged per material)
  Streets.ts                  road, pavements, curbs, side streets, ground + baked AO
  Props.ts                    blossom trees in planters, streetlights, lanterns, bollards
                              (glow halos, light pools), benches, district banners
  Traffic.ts                  night traffic both ways: bodies, head/tail lights, glows
  Beacons.ts                  red aviation beacons on the tallest roofs
src/experience/atmosphere.ts  night sky: moon, stars, moonlit clouds, city glow, cloud shadows
src/experience/WorldLighting.ts  moonlight (shadows), night sky + street-glow ambient
src/experience/spatial/
  frames.ts                   board transforms, reading poses (auto-framed per viewport),
                              road waypoints between installations
  SpatialLayer.ts             CSS3D layer: HTML boards at fixed world transforms, physical
                              WebGL boards/posts behind them, occlusion + distance fade
  structures.ts               installation frames by section: bevelled rounded frame, bronze
                              ledge, supports, pedestal with LED line, light pool, contact
                              shadow; billboard lamps and a warm backlight glow at night
src/experience/SceneManager.ts   renderer, staged build, single frame loop
src/experience/CameraController.ts  spline camera, damping, parallax, reduced-motion cuts
src/components/explore/      ExploreWorld (canvas, CSS3D layer, invisible scroll track,
                              React portals) and Installation (content per board)
src/motion/                  scroll controller (Locomotive v5 + ScrollTrigger),
                              pure camera-timeline math, journey store, navigation
```

**Scroll → camera.** In Explore mode the document contains only an invisible
track with one spacer per installation: a reading interval followed by travel.
Scroll position becomes `stopFloat`, which maps onto a position spline and a
look-at spline. Those splines pass through each installation's reading poses
and the road waypoints between them. Scrolling backward runs the same function
in reverse. The camera only moves when the visitor scrolls.

**One loop.** The GSAP ticker drives Lenis (first), the scroll controller,
WebGL rendering and the CSS3D layer.

**Readable content.** Each board's reading pose is computed from its measured
HTML size and the viewport, so it fills about 62% of the view on desktop and
about 90% on phones, leaving the city visible around it. Boards too tall for
the screen are read by tracking the camera down their face.

## Updating content

Content lives in `src/data/` (profile, experience, projects, skills). Each
board's layout is in `src/components/explore/Installation.tsx`, and the plain
fallback sections are in `src/components/sections/`.

To move or add an installation, edit `src/data/chapters.ts`:

- `s`: distance along the road
- `side` and `lateral`: which side of the road, and how far from the centre
- `width`: board width in CSS px
- `reading`: reading length in viewport heights

The camera route, the cleared space around each board and the scroll track all
follow automatically.

## Optional models

`src/experience/models.ts` is an extension point for GLB files (Draco and
Meshopt supported). It is empty by default, and nothing requires it.

## Verification

- `npm test`: camera-timeline math (monotonic, reversible), spatial map
  integrity, content facts, links and assets.
- `docs/verification/`: progress screenshots (0–100%) and a 25-frame
  scroll-through contact sheet captured from the production build.
- In the browser console, `__world.inspect()` returns the camera position and
  `anchor(id)` for any installation (its world transform and on-screen rect).

## Deploying

Import into Vercel with the defaults; every route is static. If the domain
changes, update `SITE_URL` in `src/data/profile.ts`.
