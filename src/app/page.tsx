import { JourneyShell } from "@/components/layout/JourneyShell";
import { Arrival } from "@/components/sections/Arrival";
import { Origin } from "@/components/sections/Origin";
import { Headquarters } from "@/components/sections/Headquarters";
import { Innovation } from "@/components/sections/Innovation";
import { Core } from "@/components/sections/Core";
import { Observatory } from "@/components/sections/Observatory";
import { SITE_URL, profile } from "@/data/profile";
import { featuredProjects } from "@/data/projects";

const projectsJsonLd = featuredProjects.map((p) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareSourceCode",
  name: p.title,
  description: p.summary,
  codeRepository: p.repo,
  programmingLanguage: p.stack.slice(0, 3),
  author: { "@type": "Person", name: profile.name, url: SITE_URL },
  url: `${SITE_URL}/projects/${p.slug}`,
}));

/**
 * All professional content is server-rendered HTML (crawlable, readable
 * without WebGL). JourneyShell layers the 3D world and motion on top.
 */
export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(projectsJsonLd) }} />
      <JourneyShell>
        <Arrival />
        <Origin />
        <Headquarters />
        <Innovation />
        <Core />
        <Observatory />
      </JourneyShell>
    </>
  );
}
