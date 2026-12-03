/**
 * Single source of truth for identity, links and education.
 * Facts come from the latest resume (Nov 2026) and the previous portfolio.
 */

export type ProfileLink = {
  id: string;
  label: string;
  handle: string;
  href: string;
  note?: string;
};

export const SITE_URL = "https://yash-kr-gola.vercel.app";

export const profile = {
  name: "Yash Kumar Gola",
  firstName: "Yash Kumar",
  lastName: "Gola",
  monogram: "YKG",
  role: "Software Engineer",
  focus: "Backend Systems & Applied AI",
  location: "Delhi, India",
  timezone: "UTC+5:30",
  email: "yashkrgola9012@gmail.com",
  resume: "/resume/Yash_Kumar_Gola_Resume.pdf",
  portrait: "/images/yash-portrait.png",
  headline:
    "I build reliable backend systems, scalable applications and AI-powered solutions with a focus on performance, concurrency and production reliability.",
  about: [
    "I'm a Computer Science and Engineering student at Delhi Technological University with six months of professional software development experience at a US-based AI startup. My work focuses on building reliable backend systems, optimizing databases, designing scalable APIs and integrating AI into real-world applications.",
    "I enjoy solving complex engineering problems, understanding how systems behave under pressure and turning ideas into dependable software.",
  ],
  seo: {
    title: "Yash Kumar Gola | Software Engineer & Backend Developer",
    description:
      "Software engineer specializing in scalable backend systems, production reliability and applied AI. Explore my professional experience, engineering projects and technical capabilities.",
  },
} as const;

export const education = {
  institution: "Delhi Technological University",
  short: "DTU",
  degree: "B.Tech in Computer Science and Engineering",
  period: "2023 – 2027",
  cgpa: "8.00",
  dsa: "600+",
} as const;

export const profileLinks: ProfileLink[] = [
  { id: "github", label: "GitHub", handle: "crimsonyash9012", href: "https://github.com/crimsonyash9012" },
  {
    id: "linkedin",
    label: "LinkedIn",
    handle: "yash-kumar-gola",
    href: "https://www.linkedin.com/in/yash-kumar-gola-480940282",
  },
  { id: "leetcode", label: "LeetCode", handle: "yashkrgola9012", href: "https://leetcode.com/yashkrgola9012/" },
  {
    id: "upwork",
    label: "Upwork",
    handle: "Freelance profile",
    href: "https://www.upwork.com/freelancers/~01d3b996bcec5064ad",
    note: "5.0 / 5",
  },
];
