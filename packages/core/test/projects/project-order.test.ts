import { expect, it } from "@effect/vitest";
import { orderProjects } from "../../src/index.js";

const compareNames = new Intl.Collator("en", { sensitivity: "accent" }).compare;

const PROJECTS = [
  { name: "PCA.Common", sortOrder: 0 },
  { name: "ClockTower", sortOrder: 2 },
  { name: "billing", sortOrder: 1 },
];

it("Lists projects by their set position by default", () => {
  const names = orderProjects(PROJECTS, "Custom", compareNames).map((project) => project.name);

  expect(names).toEqual(["PCA.Common", "billing", "ClockTower"]);
});

it("Lists projects by name, ignoring case, when alphabetical", () => {
  const names = orderProjects(PROJECTS, "Alphabetical", compareNames).map(
    (project) => project.name,
  );

  expect(names).toEqual(["billing", "ClockTower", "PCA.Common"]);
});
