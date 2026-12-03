/**
 * The spatial map of the portfolio.
 *
 * One continuous road runs through the city (src/experience/layout.ts). Every
 * piece of content is an *installation*: a physical board standing beside the
 * road at a distance `s` (metres along the road), on one side, facing back
 * towards the approaching visitor. The camera route, building placement and
 * content positions are all derived from this one table, so they never
 * disagree.
 *
 * Units are metres. `side` +1 = right of the direction of travel.
 */

export type Vec3 = readonly [number, number, number];

export type CameraPose = { position: Vec3; target: Vec3; fov?: number };

/** A camera pose expressed along the road: distance s, lateral offset, height. */
export type RoadPose = { s: number; lateral: number; y: number; look: { s: number; lateral: number; y: number }; fov?: number };

export type InstallationKind =
  | "hero"
  | "about"
  | "oasis"
  | "metrics"
  | "reliability"
  | "earlier"
  | "project"
  | "supporting"
  | "skills"
  | "contact";

export type Installation = {
  id: string;
  kind: InstallationKind;
  /** Accessible name of the installation region. */
  label: string;
  /** Distance along the road, metres. */
  s: number;
  side: 1 | -1;
  /** Distance of the board's centre from the road centreline. */
  lateral: number;
  /** Height of the board's lower edge above the ground. */
  base?: number;
  /** Angle between the board normal and the backward road direction (rad). */
  angle?: number;
  /** "forward" boards face the end of the road (used for the look-back finale). */
  facing?: "back" | "forward";
  /** Backward tilt so an elevated camera reads the board square-on (rad). */
  pitch?: number;
  /** Board width in CSS px (desktop / narrow screens); world metres per CSS px. */
  width: number;
  mobileWidth?: number;
  scale?: number;
  /** Fraction of the viewport the board fills at the reading position. */
  fill?: number;
  /** Camera height above the board centre at the reading position. */
  elevate?: number;
  /** Shift the reading position along the board plane (fraction of board width). */
  offset?: number;
  /** Reading interval length (viewport heights). */
  reading?: number;
  /** Height of the camera while travelling towards the next installation. */
  travelHeight?: number;
  /** Optional data key (project slug, metric group...). */
  ref?: string;
  /** Explicit reading shots (establishing views) instead of automatic framing. */
  shots?: { arrive: RoadPose; hold: RoadPose };
  /** Explicit road waypoints to the next installation. */
  route?: RoadPose[];
  /** Turn the board to face the arrive shot's camera. */
  faceCamera?: boolean;
};

export type Chapter = {
  id: string;
  number: string;
  title: string;
  location: string;
  navLabel?: string;
  /** In-page anchor (#about…) that navigates to this district. */
  anchor?: string;
  installations: Installation[];
};

export const chapters: Chapter[] = [
  {
    id: "entrance",
    number: "01",
    title: "Entrance Plaza",
    location: "Entrance Plaza",
    anchor: "arrival",
    installations: [
      {
        id: "hero",
        kind: "hero",
        label: "Introduction",
        s: 188,
        side: -1,
        lateral: 9.5,
        base: 4.4,
        width: 680,
        mobileWidth: 520,
        scale: 0.0158,
        reading: 75,
        faceCamera: true,
        // Establishing view: elevated on the plaza, the name board on the
        // left and the road running on, under the skybridge and into the city.
        shots: {
          arrive: { s: 160, lateral: 2.5, y: 14.5, look: { s: 222, lateral: -4, y: 9.5 }, fov: 44 },
          hold: { s: 166, lateral: 2, y: 13.5, look: { s: 226, lateral: -3, y: 9.5 }, fov: 44 },
        },
        // Descend along the road and pass beneath the skybridge (underside 15.6 m).
        route: [
          { s: 206, lateral: 0.5, y: 8.4, look: { s: 250, lateral: 0, y: 7 } },
          { s: 252, lateral: 0, y: 7, look: { s: 300, lateral: -4, y: 5.5 } },
        ],
      },
    ],
  },
  {
    id: "campus",
    number: "02",
    title: "Knowledge Campus",
    location: "Knowledge Campus",
    navLabel: "About",
    anchor: "about",
    installations: [{ id: "about", kind: "about", label: "About me and education", s: 330, side: -1, lateral: 11, width: 940, mobileWidth: 470 }],
  },
  {
    id: "corporate",
    number: "03",
    title: "Corporate District",
    location: "Corporate District",
    navLabel: "Experience",
    anchor: "experience",
    installations: [{ id: "oasis", kind: "oasis", label: "Experience at Oasis.io", s: 440, side: 1, lateral: 11, width: 920, mobileWidth: 470 }],
  },
  {
    id: "engineering",
    number: "04",
    title: "Engineering Campus",
    location: "Engineering Campus",
    anchor: "impact",
    installations: [
      { id: "metrics-a", kind: "metrics", ref: "0", label: "Engineering impact: database work", s: 520, side: -1, lateral: 10, width: 880, mobileWidth: 460, reading: 55 },
      { id: "metrics-b", kind: "metrics", ref: "1", label: "Engineering impact: performance", s: 575, side: 1, lateral: 10, width: 880, mobileWidth: 460, reading: 55 },
      { id: "metrics-c", kind: "metrics", ref: "2", label: "Engineering impact: integrations and quality", s: 630, side: -1, lateral: 10, width: 1000, mobileWidth: 460, reading: 55 },
      { id: "reliability", kind: "reliability", label: "Reliability, infrastructure and security", s: 705, side: 1, lateral: 12, width: 1040, mobileWidth: 470 },
      { id: "earlier", kind: "earlier", label: "Earlier roles", s: 770, side: -1, lateral: 11, width: 900, mobileWidth: 470 },
    ],
  },
  {
    id: "innovation",
    number: "05",
    title: "Innovation District",
    location: "Innovation District",
    navLabel: "Projects",
    anchor: "projects",
    installations: [
      { id: "human-atlas", kind: "project", ref: "human-atlas", label: "Human Atlas project", s: 870, side: 1, lateral: 12, width: 1040, mobileWidth: 470, reading: 90 },
    ],
  },
  {
    id: "archive",
    number: "06",
    title: "Research Archive",
    location: "Research Archive",
    installations: [
      { id: "grounded-qa", kind: "project", ref: "grounded-document-qa", label: "Grounded Document Q&A project", s: 975, side: -1, lateral: 12, width: 1040, mobileWidth: 470, reading: 90 },
    ],
  },
  {
    id: "technology",
    number: "07",
    title: "Technology District",
    location: "Technology District",
    anchor: "more-projects",
    installations: [
      { id: "codetracer", kind: "supporting", ref: "codetracer", label: "CodeTracer project", s: 1060, side: 1, lateral: 10, width: 880, mobileWidth: 460, reading: 50 },
      { id: "stakestock", kind: "supporting", ref: "stakestock", label: "StakeStock project", s: 1110, side: -1, lateral: 10, width: 880, mobileWidth: 460, reading: 50 },
      { id: "smart-trip-planner", kind: "supporting", ref: "smart-trip-planner", label: "Smart Trip Planner project", s: 1160, side: 1, lateral: 10, width: 880, mobileWidth: 460, reading: 50 },
    ],
  },
  {
    id: "computing",
    number: "08",
    title: "Computing Centre",
    location: "Computing Centre",
    navLabel: "Skills",
    anchor: "skills",
    installations: [{ id: "skills", kind: "skills", label: "Technical skills", s: 1250, side: 1, lateral: 12, angle: 0.42, width: 1240, mobileWidth: 460, fill: 0.8, reading: 80, travelHeight: 9 }],
  },
  {
    id: "observation",
    number: "09",
    title: "Observation Plaza",
    location: "Observation Plaza",
    navLabel: "Contact",
    anchor: "contact",
    installations: [
      {
        id: "contact",
        kind: "contact",
        label: "Contact and professional profiles",
        s: 1338,
        side: 1,
        lateral: 0,
        base: 13.4,
        facing: "forward",
        angle: 0,
        width: 1040,
        mobileWidth: 470,
        fill: 0.6,
        elevate: 4,
        offset: 0.3,
        reading: 120,
      },
    ],
  },
];

export const stops = chapters.flatMap((chapter, chapterIndex) =>
  chapter.installations.map((inst) => ({ ...inst, chapterIndex, chapterId: chapter.id })),
);

export type FlatStop = (typeof stops)[number];

/** Viewport heights spent travelling from one installation to the next. */
export function travelLength(from: FlatStop, to: FlatStop | undefined) {
  if (!to) return 0;
  return Math.min(190, Math.max(60, (to.s - from.s) * 0.95));
}
