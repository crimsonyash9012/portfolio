/**
 * Project data. Featured project facts come from the resume and each
 * repository's README; supporting projects come from the previous portfolio
 * and were checked against GitHub (Dec 2026).
 */

export type ProjectLink = { label: string; href: string; kind: "github" | "live" | "details" | "architecture" };

export type CaseSection = { heading: string; body: string[] };

export type ProjectMetric = { value: string; label: string; note?: string };

export type FeaturedProject = {
  slug: string;
  index: string;
  title: string;
  subtitle: string;
  summary: string;
  stack: string[];
  highlights: string[];
  metrics: ProjectMetric[];
  repo: string;
  /** Only set when a verified deployment exists. */
  live?: string;
  landmark: string;
  pipeline: { label: string; detail: string }[];
  caseStudy: CaseSection[];
  caveat?: string;
};

export type SupportingProject = {
  slug: string;
  title: string;
  kind: string;
  summary: string;
  stack: string[];
  repo?: string;
  live?: string;
  credit?: { label: string; href: string };
  image?: { src: string; alt: string; width: number; height: number };
};

export const featuredProjects: FeaturedProject[] = [
  {
    slug: "human-atlas",
    index: "01",
    title: "Human Atlas",
    subtitle: "AI Knowledge-Graph Platform",
    summary:
      "A graph-first reflection platform that turns a personal narrative into a bounded, evidence-aware knowledge graph. AI suggestions stay traceable to source evidence and are reviewed before they change the graph.",
    stack: ["TypeScript", "React", "Node.js", "Fastify", "PostgreSQL", "Redis", "Cloudflare R2", "Docker", "Azure", "GitHub Actions"],
    highlights: [
      "Retry-safe graph writes using idempotency keys",
      "Optimistic version checks and PostgreSQL row locks",
      "LLM calls run outside database transactions, with versions revalidated before commit",
      "Provider-neutral LLM gateway with timeouts and fallback across Gemini, Groq and OpenRouter",
      "PostgreSQL row-level security for tenant isolation, added after a test caught a cross-tenant gap",
      "AES-256-GCM encryption and capped, cursor-paginated graph queries",
      "32 automated tests; Docker deployment on Azure with CI gates for tests, types, migrations and secrets",
    ],
    metrics: [
      { value: "32", label: "Automated tests" },
      { value: "3", label: "LLM providers behind one gateway" },
      { value: "RLS", label: "Tenant isolation in PostgreSQL" },
    ],
    repo: "https://github.com/crimsonyash9012/human_atlas",
    landmark: "Knowledge Research Facility",
    pipeline: [
      { label: "Narrative", detail: "Immutable source text captured per workspace" },
      { label: "Extraction", detail: "LLM gateway proposes graph changes outside DB transactions" },
      { label: "Patch review", detail: "User accepts or rejects proposed nodes and edges" },
      { label: "Versioned commit", detail: "Idempotency key + version check + row lock, then commit" },
      { label: "Graph", detail: "Cursor-paginated, capped reads behind row-level security" },
    ],
    caseStudy: [
      {
        heading: "Problem",
        body: [
          "Reflection tools that use AI tend to blur the line between what a person actually wrote and what a model inferred. Human Atlas keeps that distinction visible: direct writing, faithful extraction, AI possibilities and user-confirmed meaning are separate states in the graph.",
          "That makes the backend the hard part. Graph edits come from both people and slow, failure-prone model calls, and they must never silently overwrite one another or leak between workspaces.",
        ],
      },
      {
        heading: "Architecture",
        body: [
          "A React client (graph canvas, timeline and an accessible outline view) talks to a Node.js + TypeScript Fastify API. PostgreSQL holds canonical graph state, Redis supports rate limits and short-lived locks, and Cloudflare R2 stores private narratives and exports.",
          "Production integrations sit behind explicit adapter ports, so the project runs locally with deterministic fixtures and never impersonates real infrastructure.",
        ],
      },
      {
        heading: "Engineering decisions",
        body: [
          "Model calls run outside database transactions. The API records the graph version it started from, calls the LLM gateway, then revalidates that version under a row lock before committing, so a long model call never holds a lock and a stale proposal can't overwrite newer edits.",
          "Every write carries an idempotency key, so client retries after a timeout are safe. The LLM gateway is provider-neutral, with per-call timeouts and fallback across Gemini, Groq and OpenRouter.",
        ],
      },
      {
        heading: "Reliability and security",
        body: [
          "A test caught a cross-tenant data-access gap; it was fixed at the database layer with PostgreSQL row-level security rather than relying on application filters alone. The service also adds AES-256-GCM encryption, and graph queries are capped and cursor-paginated.",
          "32 automated tests cover the main workflows. The service ships as a Docker image to Azure, and CI gates every change on tests, type checks, migration coverage and secret scanning.",
        ],
      },
    ],
  },
  {
    slug: "grounded-document-qa",
    index: "02",
    title: "Grounded Document Q&A",
    subtitle: "Hybrid Retrieval With Measured Accuracy",
    summary:
      "Upload PDFs, ask questions and get answers that cite the page they came from, or an honest “I don't know”. A RAG pipeline written from scratch in Python, with an offline evaluation harness that measures every stage.",
    stack: ["Python", "FastAPI", "FAISS", "BM25", "SentenceTransformers", "SQLite", "Docker"],
    highlights: [
      "RAG pipeline built from scratch, without LangChain",
      "BM25 + FAISS hybrid retrieval fused with Reciprocal Rank Fusion",
      "Cross-encoder reranking",
      "Offline evaluation harness: Recall@k, MRR, threshold sweep, per-stage p50/p95 latency",
      "Background PDF ingestion with a SQLite job table and SHA-256 document deduplication",
      "Citation validation and an OpenAI-compatible LLM layer with offline extractive fallback",
      "37 offline tests",
    ],
    metrics: [
      { value: "0.98", label: "Recall@5", note: "vs 0.88 dense-only" },
      { value: "0.88", label: "MRR@10", note: "vs 0.72 dense-only" },
      { value: "61→81%", label: "Top-1 retrieval accuracy with reranking" },
    ],
    repo: "https://github.com/crimsonyash9012/rag-doc-qa",
    landmark: "Information Retrieval Archive",
    pipeline: [
      { label: "Ingestion", detail: "Background PDF jobs, SHA-256 dedup" },
      { label: "Chunking", detail: "Sentence-aware chunks stored in SQLite" },
      { label: "Hybrid retrieval", detail: "BM25 + FAISS, fused with RRF" },
      { label: "Reranking", detail: "Cross-encoder over fused candidates" },
      { label: "Grounded answer", detail: "Abstention gate + validated citations" },
    ],
    caveat:
      "These are retrieval metrics on a 62-question set (178 chunks): they measure whether the right evidence is found, not the accuracy of generated answers.",
    caseStudy: [
      {
        heading: "Problem",
        body: [
          "Document Q&A systems are easy to demo and hard to trust. Without measurement you can't tell whether a wrong answer came from retrieval, ranking or generation, or whether the system should have said “I don't know”.",
          "The goal was a small, inspectable pipeline where every stage is measured offline before anything is tuned.",
        ],
      },
      {
        heading: "Architecture",
        body: [
          "PDFs are ingested by background jobs tracked in a SQLite job table, deduplicated by SHA-256, split into sentence-aware chunks and embedded with a MiniLM SentenceTransformer. SQLite is the source of truth; the FAISS and BM25 indexes are rebuilt from it.",
          "A question runs through BM25 and FAISS in parallel, the rankings are fused with Reciprocal Rank Fusion, and a cross-encoder reranks the candidates. If the best match falls below a calibrated threshold the API abstains; otherwise an OpenAI-compatible LLM (or an offline extractive fallback) answers with citations that are validated against the retrieved chunks.",
        ],
      },
      {
        heading: "Measured results",
        body: [
          "On 4 PDFs (178 chunks) and 62 questions (41 answerable, 21 unanswerable), hybrid retrieval with reranking reached Recall@5 0.98 and MRR@10 0.88, against 0.88 and 0.72 for dense-only search. Reranking lifted top-1 retrieval accuracy from 61% to 81%.",
          "Caveat recorded in the repository: questions were LLM-drafted from chunks, which favours BM25's keyword matching.",
        ],
      },
      {
        heading: "Latency and abstention trade-offs",
        body: [
          "Per-stage timing showed the median request takes about 460 ms on CPU, and reranking accounts for roughly 99% of it, while retrieval itself takes a few milliseconds. Reranking stays because of the top-1 gain, and the trade-off is documented rather than hidden.",
          "A threshold sweep set the abstention gate: at 0.65, false answers on out-of-scope questions drop to 4.8%, at the cost of answering only 54% of in-scope questions. That limitation of a similarity gate on a single-topic corpus is stated openly.",
        ],
      },
    ],
  },
];

export const supportingProjects: SupportingProject[] = [
  {
    slug: "codetracer",
    title: "CodeTracer",
    kind: "Full-stack web app",
    summary:
      "A DSA practice platform with a code editor, C++ execution, AI hints, step-by-step algorithm visualizations, private timed contests and leaderboards.",
    stack: ["React", "TypeScript", "Express", "Socket.IO", "PostgreSQL", "Prisma", "Judge0", "OpenAI"],
    repo: "https://github.com/crimsonyash9012/codetracer",
    live: "https://codetracer.up.railway.app/",
    credit: { label: "Based on tanishbajaj101/codetracer", href: "https://github.com/tanishbajaj101/codetracer" },
    image: {
      src: "/images/projects/codetracer-preview.webp",
      alt: "CodeTracer coding practice landing page",
      width: 1280,
      height: 800,
    },
  },
  {
    slug: "stakestock",
    title: "StakeStock",
    kind: "Real-time trading simulation",
    summary:
      "A simulated stock market for IPL players. Prices come from an order book matching buyers and sellers, with market and limit orders, live trades and portfolio P&L.",
    stack: ["Go", "React", "TypeScript", "PostgreSQL", "Redis", "WebSockets", "Docker Compose"],
    repo: "https://github.com/crimsonyash9012/playerstock",
    live: "https://playerstock.up.railway.app/login",
    credit: { label: "Based on tanishbajaj101/playerstock", href: "https://github.com/tanishbajaj101/playerstock" },
    image: {
      src: "/images/projects/stakestock-preview.webp",
      alt: "StakeStock landing page with example IPL player prices",
      width: 1280,
      height: 800,
    },
  },
  {
    slug: "smart-trip-planner",
    title: "Smart Trip Planner",
    kind: "Cross-platform mobile app",
    summary:
      "A Flutter app that generates itineraries with Groq-hosted LLaMA 3.3 70B, enriches them with Google Places data, supports follow-up chat and keeps trips offline with Isar.",
    stack: ["Flutter", "Dart", "Groq LLaMA 3.3", "Google Places API", "Isar"],
    repo: "https://github.com/crimsonyash9012/smart_trip_planner_new",
  },
];

export const allProjectSlugs = [...featuredProjects.map((p) => p.slug)];

export function getFeaturedProject(slug: string) {
  return featuredProjects.find((p) => p.slug === slug);
}
