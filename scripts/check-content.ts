// Structural check on authored problems. No API key, no network — safe to run
// in CI or a pre-commit hook.
//
//   npm run check-content

import { PROBLEMS } from "../lib/problems";
import { validateProblems } from "../lib/problems/schema";
import { CALIBRATION_SETS } from "../lib/calibration";

const issues = validateProblems(PROBLEMS);
const errors = issues.filter((i) => i.level === "error");
const warnings = issues.filter((i) => i.level === "warning");

for (const p of PROBLEMS) {
  const mine = issues.filter((i) => i.problemId === p.id);
  const bad = mine.some((i) => i.level === "error");
  const weights = p.rubric.reduce((s, d) => s + d.weight, 0);
  const calibrated = CALIBRATION_SETS.some((s) => s.problemId === p.id);

  console.log(
    `${bad ? "✗" : "✓"} ${p.id.padEnd(16)} ${String(p.rubric.length).padStart(2)} dimensions, weights=${weights}` +
      (calibrated ? "" : "   (no calibration set — rubric unproven)"),
  );
  for (const i of mine) {
    console.log(`    ${i.level === "error" ? "ERROR" : "warn "}  ${i.message}`);
  }
}

console.log(
  `\n${PROBLEMS.length} problems · ${errors.length} error(s) · ${warnings.length} warning(s)`,
);

if (errors.length > 0) process.exit(1);
