import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { featuredProjects, supportingProjects } from "../src/data/projects.ts";
import { oasis, earlierRoles } from "../src/data/experience.ts";
import { profile, profileLinks } from "../src/data/profile.ts";

const root = join(import.meta.dirname, "..");

test("all external links are https", () => {
  const links = [
    ...profileLinks.map((l) => l.href),
    ...featuredProjects.flatMap((p) => [p.repo, p.live].filter(Boolean) as string[]),
    ...supportingProjects.flatMap((p) => [p.repo, p.live, p.credit?.href].filter(Boolean) as string[]),
    ...earlierRoles.map((r) => r.certificateUrl).filter(Boolean) as string[],
  ];
  for (const href of links) assert.match(href, /^https:\/\//, href);
});

test("every GitHub link points to the owner's own account", () => {
  const links = [
    ...profileLinks.map((l) => l.href),
    ...featuredProjects.map((p) => p.repo),
    ...supportingProjects.flatMap((p) => [p.repo, p.credit?.href]),
  ].filter((h): h is string => !!h && h.includes("github.com"));
  for (const href of links) assert.match(href, /^https:\/\/github\.com\/crimsonyash9012(\/|$)/, href);
});

test("featured projects: Human Atlas and Grounded Document Q&A, unique slugs", () => {
  const slugs = featuredProjects.map((p) => p.slug);
  assert.deepEqual(slugs, ["human-atlas", "grounded-document-qa"]);
  for (const p of featuredProjects) {
    assert.ok(p.caseStudy.length >= 3, `${p.slug} needs a case study`);
    assert.equal(p.live, undefined, "no live demo without a verified deployment");
  }
});

test("resume facts are preserved", () => {
  const values = Object.fromEntries(oasis.metrics.map((m) => [m.id, m]));
  assert.equal(values.tables.value, 119);
  assert.equal(values.owned.value, 9);
  assert.equal(values.llm.value, 17);
  assert.equal(values.providers.value, 9);
  assert.equal(values.tests.from, 8);
  assert.equal(values.tests.value, 44);
  assert.equal(values.migrations.from, 1);
  assert.equal(values.migrations.value, 14);
  assert.equal(oasis.period, "Feb 2026 – Jul 2026");
});

test("referenced local assets exist", () => {
  const assets = [
    profile.resume,
    profile.portrait,
    oasis.image.src,
    ...supportingProjects.map((p) => p.image?.src).filter(Boolean) as string[],
  ];
  for (const a of assets) assert.ok(existsSync(join(root, "public", a)), `missing public${a}`);
});
