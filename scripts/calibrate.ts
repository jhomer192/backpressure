// Runs golden answers through the REAL grader and checks each lands in its
// expected score band.
//
//   npm run calibrate              all problems that have a calibration set
//   npm run calibrate url-shortener
//
// Makes real Sonnet calls. This is DEV TOOLING — Jack tuning his own rubrics —
// so it builds its own Agent SDK provider with allowOAuthLogin, letting it run
// on the local Claude Code login when no ANTHROPIC_API_KEY is present. It calls
// createAgentSdkProvider() directly rather than getProvider() precisely so that
// the product's provider stays API-key-only: the exception lives here, in a
// script, not in anything a request can reach.
//
// A failure here is almost always a RUBRIC bug, not a grader bug. Read the
// rationale on the failing case: it says what the case was written to prove.

import { config } from "dotenv";
import { MODELS } from "../lib/llm";
import { createAgentSdkProvider } from "../lib/llm/agent-sdk";
import { buildReviewSystem, buildSubmission } from "../lib/prompts";
import { getProblem, PROBLEMS } from "../lib/problems";
import { verdictTool, type Verdict } from "../lib/verdict";
import { CALIBRATION_SETS, getCalibrationSet } from "../lib/calibration";
import type { GoldenCase } from "../lib/calibration/types";

config({ path: ".env.local", quiet: true });

// Dev-only: may authenticate with the local Claude Code login. See the billing
// note in lib/llm/agent-sdk.ts.
const provider = createAgentSdkProvider({ allowOAuthLogin: true });

type Outcome = {
  problemId: string;
  golden: GoldenCase;
  verdict?: Verdict;
  error?: string;
  scoreOk: boolean;
  passOk: boolean;
};

async function runCase(problemId: string, golden: GoldenCase): Promise<Outcome> {
  const problem = getProblem(problemId)!;
  try {
    const verdict = await provider.structured<Verdict>({
      model: MODELS.review,
      system: buildReviewSystem(problem),
      prompt: buildSubmission(golden.graph, golden.transcript),
      tool: verdictTool(problem.rubric.length),
      maxTokens: 1500,
    });
    return {
      problemId,
      golden,
      verdict,
      scoreOk:
        verdict.overall >= golden.expect.min && verdict.overall <= golden.expect.max,
      passOk: verdict.wouldPass === golden.expect.wouldPass,
    };
  } catch (e) {
    return {
      problemId,
      golden,
      error: e instanceof Error ? e.message : String(e),
      scoreOk: false,
      passOk: false,
    };
  }
}

async function main() {
  console.log(
    process.env.ANTHROPIC_API_KEY
      ? "auth: ANTHROPIC_API_KEY (pay-as-you-go)"
      : "auth: no API key set — falling back to the local Claude Code login (dev only)",
  );

  const requested = process.argv[2];
  const sets = requested
    ? [getCalibrationSet(requested)].filter((s) => s != null)
    : CALIBRATION_SETS;

  if (sets.length === 0) {
    console.error(
      requested
        ? `No calibration set for "${requested}".\nHave: ${CALIBRATION_SETS.map((s) => s.problemId).join(", ") || "(none)"}`
        : "No calibration sets defined.",
    );
    process.exit(2);
  }

  const uncalibrated = PROBLEMS.filter(
    (p) => !CALIBRATION_SETS.some((s) => s.problemId === p.id),
  );

  const outcomes: Outcome[] = [];
  for (const set of sets) {
    console.log(`\n${set.problemId}  (${MODELS.review})`);
    console.log("─".repeat(64));

    // Cases within a problem are independent — run them together.
    const results = await Promise.all(
      set.cases.map((golden) => runCase(set.problemId, golden)),
    );

    for (const r of results) {
      outcomes.push(r);
      const { golden } = r;
      const band = `expect ${golden.expect.min}-${golden.expect.max}`;
      const label = `${golden.kind.padEnd(12)} ${golden.key.padEnd(22)}`;

      if (r.error) {
        console.log(`  ERR  ${label} ${r.error}`);
        continue;
      }
      const v = r.verdict!;
      const ok = r.scoreOk && r.passOk;
      console.log(
        `  ${ok ? "✓" : "✗"}   ${label} scored ${String(v.overall).padStart(3)}  ${band}` +
          `  pass=${v.wouldPass}${r.passOk ? "" : ` (expected ${golden.expect.wouldPass})`}`,
      );
      if (!ok) {
        console.log(`        why this case exists: ${golden.rationale}`);
        console.log(`        grader said: ${v.summary}`);
        for (const d of v.dimensions) {
          console.log(`          ${String(d.score).padStart(3)}  ${d.title}`);
        }
      }
    }
  }

  const failed = outcomes.filter((o) => !o.scoreOk || !o.passOk);
  console.log(`\n${outcomes.length - failed.length}/${outcomes.length} cases in band`);

  // The alternative-design case is the one worth calling out by name: if it fails,
  // the rubric is grading resemblance to the reference architecture.
  const altFailed = failed.filter((o) => o.golden.kind === "alternative");
  if (altFailed.length > 0) {
    console.log(
      `\n⚠  ${altFailed.length} ALTERNATIVE-design case(s) failed. The rubric is likely\n` +
        `   rewarding resemblance to the reference architecture rather than grading the\n` +
        `   design. Rewrite the failing dimensions as properties, not components.`,
    );
  }

  if (uncalibrated.length > 0) {
    console.log(
      `\nnote: no calibration set for ${uncalibrated.map((p) => p.id).join(", ")} — those rubrics are unproven.`,
    );
  }

  if (failed.length > 0) process.exit(1);
}

main();
