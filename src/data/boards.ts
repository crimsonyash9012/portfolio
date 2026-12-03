/**
 * Short copy for the boards in the 3D city: what was done, in a line or two.
 * Every fact here comes from the full data (profile.ts, experience.ts,
 * projects.ts); Quick View and the project pages still show the detail.
 */

export const heroBoard = {
  lead: "I build reliable backend systems and AI-powered products that perform in production.",
};

export const aboutBoard = {
  title: ["The engineer", "behind the systems."],
  lead: "Computer Science student at Delhi Technological University, with six months of production backend work at a US-based AI startup.",
  body: "I design APIs, tune databases and bring AI into real products.",
  facts: [
    { value: "8.00", label: "CGPA · B.Tech CSE" },
    { value: "600+", label: "DSA problems solved" },
    { value: "2027", label: "Graduating · DTU" },
  ],
};

export const oasisBoard = {
  lead: "Built and debugged features on a production FastAPI + PostgreSQL service with 119 tables — first as a freelancer, then as an intern.",
};

/** Engineering impact: one board per group of Oasis metrics, each with a one-line detail. */
export const metricBoards = [
  { title: ["Production", "database work."], ids: ["tables", "owned"] },
  { title: ["Fewer calls,", "faster dashboards."], ids: ["llm", "n1"] },
  { title: ["Integrations and", "a sturdier codebase."], ids: ["providers", "tests", "migrations"] },
];

export const metricDetail: Record<string, string> = {
  tables: "Worked across the production PostgreSQL schema.",
  owned: "Including a one-transaction workflow reset that keeps evidence and audit history.",
  llm: "Two-stage confidence triage with SHA-256 result caching.",
  n1: "About 100 queries per dashboard load, replaced by batched aggregates.",
  providers: "One interface, with dedup, rate limits and backoff.",
  tests: "A broader automated test suite.",
  migrations: "A longer, versioned schema history.",
};

export const reliabilityBoard = {
  title: ["Reliability is", "a feature."],
  items: [
    { title: "Background jobs", body: "Celery + Redis workers from one Docker image" },
    { title: "Observability", body: "Health checks, request-ID tracing, Sentry alerts" },
    { title: "Security", body: "User-scoped data access, strict CORS allowlist" },
    { title: "Releases", body: "Smoke-tested Docker deploys" },
  ],
};

/** Earlier roles, keyed by company. */
export const earlierSummary: Record<string, string> = {
  "Mahakalinfra Esolution Pvt. Ltd.": "Real-time traffic monitoring: 26 vehicle types with YOLOv8 on CPU, ~30% fewer truck–SUV mix-ups.",
  Woohl: "Seven Flutter screens and features for Android and iOS.",
  "Delhi Technological University": "Model accuracy from 74.8% to 85.7% across 100,000+ histopathology images.",
};

export const projectBoards: Record<string, { lead: string; highlights: string[]; stack: string[]; caveat?: string }> = {
  "human-atlas": {
    lead: "Turns a personal narrative into an evidence-aware knowledge graph, where every AI suggestion is traceable and reviewed.",
    highlights: ["Retry-safe, versioned graph writes with row locks", "LLM calls kept outside DB transactions", "Row-level security for tenant isolation"],
    stack: ["TypeScript", "Fastify", "PostgreSQL", "Redis", "Azure"],
  },
  "grounded-document-qa": {
    lead: "Ask your PDFs a question and get an answer that cites the page, or an honest “I don't know”. RAG built from scratch, measured at every stage.",
    highlights: ["Hybrid BM25 + FAISS retrieval with RRF", "Cross-encoder reranking", "Validated citations behind an abstention gate"],
    stack: ["Python", "FastAPI", "FAISS", "BM25", "SQLite"],
    caveat: "Retrieval metrics on a 62-question benchmark.",
  },
};

export const supportingSummary: Record<string, string> = {
  codetracer: "DSA practice with a code editor, C++ execution, AI hints, algorithm visualisations and timed contests.",
  stakestock: "A simulated stock market for IPL players, priced live by an order book.",
  "smart-trip-planner": "A Flutter app that plans trips with LLaMA 3.3 70B and Google Places, and works offline.",
};

/** Skills, shortened for the board (Quick View lists everything). */
export const skillsBoard: Record<string, string[]> = {
  languages: ["Python", "TypeScript", "JavaScript", "SQL", "Java", "C++"],
  backend: ["FastAPI", "Node.js", "Fastify", "REST", "WebSockets", "Celery", "SQLAlchemy"],
  data: ["PostgreSQL", "Redis", "MongoDB", "FAISS", "RAG", "LangChain"],
  frontend: ["React", "Next.js", "Tailwind CSS"],
  infra: ["Docker", "GitHub Actions", "AWS ECS", "Azure", "Sentry", "Linux"],
  fundamentals: ["DSA", "DBMS", "OS", "Networks", "LLD", "Concurrency"],
};

export const contactBoard = {
  title: ["Let's build", "what matters."],
  lead: "Building reliable software or AI products? Let's talk.",
};
