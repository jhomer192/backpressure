// Structural validation for authored problems. Hand-rolled rather than pulling
// in a schema library — it's a few rules, and the interesting failures here are
// content mistakes (weights that don't sum, an empty criteria string), not
// arbitrary shape-checking.
//
// Run via `npm run check-content`. This catches the class of bug that would
// otherwise silently skew every score a problem ever produces.

import type { Problem } from "./types";

// Rubric criteria should describe a property the design achieves, not a
// component it contains — a rubric that names specific technologies grades
// resemblance to the reference rather than the design itself. These are the
// obvious offenders; the check is a warning, not an error, since a criteria
// line may legitimately mention one as an example.
const COMPONENT_WORDS = [
  "redis",
  "cassandra",
  "kafka",
  "dynamodb",
  "postgres",
  "mysql",
  "memcached",
  "rabbitmq",
];

export type ContentIssue = {
  problemId: string;
  level: "error" | "warning";
  message: string;
};

function blank(s: unknown): boolean {
  return typeof s !== "string" || s.trim().length === 0;
}

function validateProblem(p: Problem): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const err = (message: string) =>
    issues.push({ problemId: p.id || "(missing id)", level: "error", message });
  const warn = (message: string) =>
    issues.push({ problemId: p.id || "(missing id)", level: "warning", message });

  if (blank(p.id)) err("id is empty");
  else if (!/^[a-z0-9-]+$/.test(p.id)) err(`id "${p.id}" must be kebab-case`);

  for (const field of ["title", "blurb", "prompt", "scale", "referenceArchitecture"] as const) {
    if (blank(p[field])) err(`${field} is empty`);
  }

  if (!blank(p.referenceArchitecture) && p.referenceArchitecture.length < 200) {
    warn(
      `referenceArchitecture is only ${p.referenceArchitecture.length} chars — it calibrates the grader's judgment, so thin content here means sloppy grading`,
    );
  }

  if (!p.requirements?.length) err("requirements is empty");
  if (!p.seniorAdditions?.length) err("seniorAdditions is empty");
  if (!p.followUps?.length) err("followUps is empty");

  // The rubric is the part that must be exactly right.
  const rubric = p.rubric ?? [];
  if (rubric.length < 2) {
    err(`rubric has ${rubric.length} dimension(s) — need at least 2`);
  }

  const total = rubric.reduce((sum, d) => sum + (d.weight ?? 0), 0);
  if (rubric.length > 0 && total !== 100) {
    err(`rubric weights sum to ${total}, must be 100`);
  }

  const seenKeys = new Set<string>();
  for (const d of rubric) {
    const where = d.key || d.title || "(unnamed dimension)";
    if (blank(d.key)) err("a rubric dimension has an empty key");
    else if (seenKeys.has(d.key)) err(`duplicate rubric key "${d.key}"`);
    else seenKeys.add(d.key);

    if (blank(d.title)) err(`rubric "${where}" has an empty title`);
    if (blank(d.criteria)) err(`rubric "${where}" has empty criteria`);
    else if (d.criteria.length < 60) {
      warn(
        `rubric "${where}" criteria is only ${d.criteria.length} chars — vague criteria grade vaguely`,
      );
    }
    if (typeof d.weight !== "number" || d.weight <= 0) {
      err(`rubric "${where}" has a non-positive weight`);
    }

    const named = COMPONENT_WORDS.filter((w) =>
      (d.criteria ?? "").toLowerCase().includes(w),
    );
    if (named.length > 0) {
      warn(
        `rubric "${where}" names specific tech (${named.join(", ")}) — criteria should describe the property to achieve, so a different-but-valid choice still scores. Fine if it's only an example.`,
      );
    }
  }

  return issues;
}

export function validateProblems(problems: Problem[]): ContentIssue[] {
  const issues = problems.flatMap(validateProblem);

  const seenIds = new Set<string>();
  for (const p of problems) {
    if (seenIds.has(p.id)) {
      issues.push({
        problemId: p.id,
        level: "error",
        message: `duplicate problem id "${p.id}"`,
      });
    }
    seenIds.add(p.id);
  }

  return issues;
}
