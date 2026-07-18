// Smoke-tests EVERY problem's grader path end to end.
//
//   npm run smoke                 all problems
//   npm run smoke slack youtube   just these
//
// For each problem it submits a generic MEDIOCRE design — the right shape (client,
// load balancer, API, database, cache) but no problem-specific reasoning — to the
// REAL grader and asserts the verdict is (a) structurally valid, (b) shaped to THIS
// rubric: one dimension per rubric dimension, each scored 0-100, and (c)
// discriminating: a shape-only design with no reasoning must not clear a senior
// loop (wouldPass false, overall below the pass threshold).
//
// Why mediocre and not garbage: pure buzzword-garbage gives the grader nothing to
// grade, so it reasonably collapses to a single dimension — which tells us nothing
// about whether the 4-dimension path works. A plausible-but-shallow design
// exercises every dimension while still being an easy, unambiguous fail on all 100
// problems (each has a hard core this generic design never addresses).
//
// What this proves: the grading pipeline works for every problem and no rubric
// rubber-stamps a shape-only answer. What it does NOT prove: that a GOOD design
// passes — that needs hand-authored golden answers (incl. the alternative-design
// case) run via `npm run calibrate`, which today exists only for url-shortener.
// Extending golden sets is how each rubric graduates from "smoke-tested" to
// "calibrated".
//
// Like calibrate.ts this is DEV TOOLING: it builds its own Agent SDK provider with
// allowOAuthLogin so it can run on the local Claude Code login. The exception to
// api-key-only lives here in a script, never in anything a request can reach.

import { config } from "dotenv";
import { MODELS } from "../lib/llm";
import { createAgentSdkProvider } from "../lib/llm/agent-sdk";
import { buildReviewSystem, buildSubmission } from "../lib/prompts";
import { PROBLEMS, getProblem } from "../lib/problems";
import { graphOf } from "../lib/calibration/types";
import { verdictTool, type Verdict } from "../lib/verdict";
import type { Problem } from "../lib/problems";

config({ path: ".env.local", quiet: true });

const provider = createAgentSdkProvider({ allowOAuthLogin: true });

const CONCURRENCY = 3;
const MAX_ATTEMPTS = 4;
const PASS_THRESHOLD = 70; // the grader's own bar: pass ≈ overall >= 70

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// A generic, plausibly-shaped design that addresses NO problem's hard core — the
// textbook boxes wired in a line, with a candidate who does zero reasoning. This
// is a clear fail on all 100 problems, but it gives the grader a real design to
// score across every rubric dimension.
const mediocreGraph = graphOf(
  ["Client", "Load Balancer", "API Server", "Database", "Cache"],
  [
    ["Client", "Load Balancer"],
    ["Load Balancer", "API Server"],
    ["API Server", "Database"],
    ["API Server", "Cache"],
  ],
);
const mediocreTranscript = [
  {
    role: "assistant" as const,
    content: "Walk me through your design and how it meets the requirements.",
  },
  {
    role: "user" as const,
    content:
      "Clients hit a load balancer, then app servers, then a database with a cache in front. That covers it — we can scale by adding more servers.",
  },
];

type Check = { ok: boolean; label: string };
type Outcome = {
  id: string;
  error?: string;
  verdict?: Verdict;
  checks: Check[];
};

function gradeChecks(problem: Problem, v: Verdict): Check[] {
  // The grader is told to emit "one dimension per rubric dimension, in rubric
  // order" and is never handed the rubric `key` strings (only title/weight/
  // criteria) — so the contract is count + order, not key equality. The model
  // slugifies its own keys; asserting they equal our keys would be wrong.
  const countOk = v.dimensions.length === problem.rubric.length;
  const dimsWellFormed = v.dimensions.every(
    (d) =>
      typeof d.score === "number" &&
      d.score >= 0 &&
      d.score <= 100 &&
      typeof d.title === "string" &&
      d.title.trim().length > 0,
  );

  return [
    { ok: typeof v.overall === "number" && v.overall >= 0 && v.overall <= 100, label: "overall in [0,100]" },
    { ok: typeof v.wouldPass === "boolean", label: "wouldPass is boolean" },
    { ok: countOk, label: `one dimension per rubric dimension (${v.dimensions.length}/${problem.rubric.length})` },
    { ok: dimsWellFormed, label: "each dimension scored 0-100 with a title" },
    { ok: typeof v.summary === "string" && v.summary.trim().length > 0, label: "summary non-empty" },
    { ok: v.wouldPass === false, label: "shape-only design does not pass" },
    { ok: v.overall < PASS_THRESHOLD, label: `scores below pass threshold (${PASS_THRESHOLD})` },
  ];
}

async function runProblem(id: string): Promise<Outcome> {
  const problem = getProblem(id)!;
  let lastErr = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const verdict = await provider.structured<Verdict>({
        model: MODELS.review,
        system: buildReviewSystem(problem),
        prompt: buildSubmission(mediocreGraph, mediocreTranscript),
        tool: verdictTool(problem.rubric.length),
        maxTokens: 1500,
      });
      return { id, verdict, checks: gradeChecks(problem, verdict) };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
      // Agent SDK structured output flakes under sustained load (the login gets
      // throttled across a 100-call run). Back off before retrying so the next
      // attempt lands after the burst clears.
      if (attempt < MAX_ATTEMPTS) await sleep(attempt * 4000);
    }
  }
  return { id, error: lastErr, checks: [] };
}

// Bounded worker pool: Agent SDK spawns a subprocess per call, so a wide fan-out
// both flakes and thrashes. Keep a few in flight.
async function pool<T>(ids: string[], worker: (id: string) => Promise<T>): Promise<T[]> {
  const results: T[] = new Array(ids.length);
  let next = 0;
  async function run() {
    while (next < ids.length) {
      const i = next++;
      results[i] = await worker(ids[i]);
      process.stdout.write(".");
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, ids.length) }, run));
  return results;
}

async function main() {
  console.log(
    process.env.ANTHROPIC_API_KEY
      ? "auth: ANTHROPIC_API_KEY (pay-as-you-go)"
      : "auth: no API key set — falling back to the local Claude Code login (dev only)",
  );

  const requested = process.argv.slice(2);
  const ids = requested.length
    ? requested
    : PROBLEMS.map((p) => p.id);

  const unknown = ids.filter((id) => !getProblem(id));
  if (unknown.length) {
    console.error(`unknown problem id(s): ${unknown.join(", ")}`);
    process.exit(2);
  }

  console.log(`grading ${ids.length} problem(s) with a generic shape-only design  (${MODELS.review})`);
  process.stdout.write("progress: ");
  const outcomes = await pool(ids, runProblem);
  console.log("\n");

  let failed = 0;
  for (const o of outcomes) {
    const bad = o.error != null || o.checks.some((c) => !c.ok);
    if (bad) failed++;
    const mark = bad ? "✗" : "✓";
    if (o.error) {
      console.log(`${mark} ${o.id.padEnd(26)} ERROR after ${MAX_ATTEMPTS} attempts: ${o.error}`);
      continue;
    }
    const score = o.verdict!.overall;
    const failedChecks = o.checks.filter((c) => !c.ok).map((c) => c.label);
    console.log(
      `${mark} ${o.id.padEnd(26)} scored ${String(score).padStart(3)} · pass=${o.verdict!.wouldPass}` +
        (failedChecks.length ? `  FAILED: ${failedChecks.join("; ")}` : ""),
    );
  }

  console.log(`\n${outcomes.length - failed}/${outcomes.length} problems passed smoke test`);
  if (failed > 0) process.exit(1);
}

main();
