/**
 * Professional experience. Oasis.io is taken verbatim from the latest resume;
 * earlier roles are preserved from the previous portfolio.
 */

export type Metric = {
  id: string;
  /** Large display value. Numbers are animated; `from` renders as "from → to". */
  value: number | string;
  from?: number;
  suffix?: string;
  prefix?: string;
  label: string;
  detail: string;
};

export type Stage = { period: string; title: string; mode: string };

export type EarlierRole = {
  title: string;
  company: string;
  period: string;
  location: string;
  summary: string;
  certificateUrl?: string;
};

export const oasis = {
  company: "Oasis.io",
  description: "US-based AI evidence-synthesis startup",
  period: "Feb 2026 – Jul 2026",
  location: "Remote",
  stack: ["FastAPI", "PostgreSQL", "Celery", "Redis", "Docker", "Sentry"],
  summary:
    "Built and debugged features on a production FastAPI and PostgreSQL service with a 119-table schema, starting as a freelancer and continuing as a software development intern.",
  stages: [
    { period: "Feb – Apr 2026", title: "Freelance Developer", mode: "via Upwork" },
    { period: "May – Jul 2026", title: "Software Development Intern", mode: "Remote" },
  ] satisfies Stage[],
  metrics: [
    {
      id: "tables",
      value: 119,
      label: "Tables",
      detail: "Worked on a production PostgreSQL database containing 119 tables.",
    },
    {
      id: "owned",
      value: 9,
      label: "Tables owned",
      detail:
        "Owned functionality across nine tables and implemented a single ACID transaction to reset review workflows by search hash, preserving source evidence and audit history.",
    },
    {
      id: "llm",
      value: 17,
      suffix: "%",
      label: "Fewer LLM calls",
      detail:
        "Redesigned the flow into a two-stage confidence-based triage cascade with SHA-256 result caching and semaphore-bounded concurrency.",
    },
    {
      id: "n1",
      value: "N+1",
      label: "Query pattern eliminated",
      detail:
        "Replaced a pattern issuing around 100 queries per dashboard load with batched GROUP BY aggregates; also fixed silent state reverts caused by an unpersisted field.",
    },
    {
      id: "providers",
      value: 9,
      label: "Search providers",
      detail:
        "Integrated nine search providers behind one interface with database-backed deduplication, API-aware rate limiting, Retry-After handling and exponential backoff.",
    },
    {
      id: "tests",
      value: 44,
      from: 8,
      label: "Test modules",
      detail: "Grew the automated test suite from 8 to 44 modules while improving production reliability.",
    },
    {
      id: "migrations",
      value: 14,
      from: 1,
      label: "Database migrations",
      detail: "Extended the database migration history from 1 to 14 migrations.",
    },
  ] satisfies Metric[],
  details: [
    {
      title: "Background processing",
      body: "Moved async processing to Celery + Redis workers running from a single Docker image.",
    },
    {
      title: "Observability",
      body: "Added dependency health checks, request-ID tracing, Sentry alerts and smoke gates against stale-build releases.",
    },
    {
      title: "Security hardening",
      body: "Enforced user-scoped data access and a credentialed CORS allowlist; removed mock authentication paths and stack-trace leaks.",
    },
    {
      title: "Deployment",
      body: "Docker-based deployment with health checks and pre-release smoke tests guarding each release.",
    },
  ],
  testimonial: {
    quote:
      "Yash made valuable contributions to the development of OASIS, including research database integrations, PRISMA workflows, and study-management functionality.",
    source: "OASIS client on Upwork",
    rating: "5.0 / 5",
  },
  image: {
    src: "/images/projects/oasis-preview.webp",
    alt: "OASIS landing page with its evidence synthesis dashboard",
    width: 1468,
    height: 715,
  },
} as const;

export const earlierRoles: EarlierRole[] = [
  {
    title: "Machine Learning Intern",
    company: "Mahakalinfra Esolution Pvt. Ltd.",
    period: "Dec 2025 – Jan 2026",
    location: "Remote",
    summary:
      "Real-time traffic monitoring that classified 26 vehicle types with a YOLOv8 fisheye model on Intel OpenVINO CPU inference; cut truck–SUV confusion by about 30%.",
    certificateUrl: "https://drive.google.com/file/d/1VsZVJ4pNq8KmWDlxl0mvqNTk8SGRDneU/view",
  },
  {
    title: "App Development Intern",
    company: "Woohl",
    period: "Sep – Nov 2025",
    location: "Delhi, on-site",
    summary: "Delivered seven Flutter and Dart screens and features for Android and iOS with reusable widgets and state management.",
    certificateUrl: "https://drive.google.com/file/d/1RBYTeEghj7JSOVEX7inhT7pIvae0Vb1A/view",
  },
  {
    title: "AI Research Intern",
    company: "Delhi Technological University",
    period: "Jun – Jul 2024",
    location: "New Delhi",
    summary:
      "Analyzed 100,000+ histopathology images and nine single-cell RNA-seq datasets; improved average model accuracy from 74.8% to 85.7%.",
    certificateUrl: "https://drive.google.com/file/d/1z3KGkAgo8Mz_Cned0yCVljXC2ZYKjtDq/view",
  },
];
