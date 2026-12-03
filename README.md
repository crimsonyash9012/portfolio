# The Engineer's World — Yash Kumar Gola

A portfolio that exists **inside** a procedurally generated white architectural city.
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

## Two modes

| Mode | What it is |
| --- | --- |
| **Explore City** (default) | Persistent WebGL city; content is real HTML placed in world space with `CSS3DRenderer`. |
| **Quick View** | The conventional, server-rendered layout (dark theme). Used for the toggle, no-WebGL browsers and crawlers. |

Only one mode is in the accessibility tree at a time. The toggle sits in the
masthead, and the choice persists in `localStorage` (`ykg:prefs:v2`). If WebGL
is unavailable or fails, a visible notice explains the switch to Quick View;
there is no silent fallback.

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
  Streets.ts                  road, pavements, curbs, side streets, ground + baked AO, sky/fog
  Props.ts                    blossom trees in planters, streetlights, lanterns, bollards,
                              benches, district banners (instanced)
src/experience/spatial/
  frames.ts                   board transforms, reading poses (auto-framed per viewport),
                              road waypoints between installations
  SpatialLayer.ts             CSS3D layer: HTML boards at fixed world transforms, physical
                              WebGL boards/posts behind them, occlusion + distance fade
  structures.ts               installation frames by section: bevelled rounded frame, bronze
                              ledge, supports, pedestal with LED line, light pool, contact shadow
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
board's layout is in `src/components/explore/Installation.tsx`, and the Quick
View sections are in `src/components/sections/`.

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
