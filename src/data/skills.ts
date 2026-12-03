export type SkillModule = {
  id: string;
  code: string;
  title: string;
  items: string[];
};

/** Categories mirror the resume. No proficiency ratings by design. */
export const skillModules: SkillModule[] = [
  { id: "languages", code: "M-01", title: "Languages", items: ["Python", "TypeScript", "JavaScript", "SQL", "Java", "C++"] },
  {
    id: "backend",
    code: "M-02",
    title: "Backend & distributed processing",
    items: ["FastAPI", "Node.js", "Fastify", "REST APIs", "WebSockets", "Socket.IO", "Celery", "SQLAlchemy", "Alembic"],
  },
  {
    id: "data",
    code: "M-03",
    title: "Data & AI",
    items: ["PostgreSQL", "Redis", "SQLite", "MySQL", "MongoDB", "FAISS", "BM25", "RAG", "Rerankers", "LLM gateways", "LangChain"],
  },
  { id: "frontend", code: "M-04", title: "Frontend", items: ["React", "Next.js", "Tailwind CSS"] },
  {
    id: "infra",
    code: "M-05",
    title: "Infrastructure & tools",
    items: ["Docker", "GitHub Actions", "AWS ECS", "Azure", "Sentry", "Linux", "Git"],
  },
  {
    id: "fundamentals",
    code: "M-06",
    title: "CS fundamentals",
    items: ["Data Structures & Algorithms", "DBMS", "Operating Systems", "Computer Networks", "Low-Level Design", "Object-Oriented Design", "Concurrency"],
  },
];
