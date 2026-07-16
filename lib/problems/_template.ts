// TEMPLATE — copy to lib/problems/<id>.ts, fill in, add to index.ts, then:
//   npm run check-content      structure (weights, required fields) — no API key
//   npm run calibrate <id>     quality (does it actually grade right?) — needs a key
//
// Not exported from the barrel, so it never ships as a real problem.
//
// ─────────────────────────────────────────────────────────────────────────────
// HOW TO WRITE A RUBRIC THAT ISN'T BROKEN
//
// The whole product rests on the score meaning something. The way that breaks is
// subtle: you write criteria that describe YOUR solution, and then the grader
// rewards candidates for resembling it. A strong engineer who solved it another
// way gets marked down, and the score is now worthless.
//
// So: criteria describe a PROPERTY THE DESIGN ACHIEVES, not a component it has.
//
//   BAD   "Uses Redis to cache code→URL lookups."
//         → fails an edge-cache design that's arguably better.
//   GOOD  "The hot read path avoids hitting durable storage for popular keys —
//          by any mechanism — and the candidate can say why their choice holds
//          at the stated read skew."
//
//   BAD   "Uses Kafka for async click tracking."
//   GOOD  "Click tracking is off the redirect's critical path, and the candidate
//          can explain what's lost if that path drops an event."
//
// Rules of thumb:
//   - If a criterion names a technology, it should be an example ("e.g. Redis"),
//     never the requirement. check-content warns when it spots one.
//   - Ask of each criterion: "could a good engineer satisfy the requirement and
//     still fail this?" If yes, it's grading resemblance. Rewrite it.
//   - Weights sum to 100. Weight by what actually separates a senior from a
//     mid-level engineer on THIS problem — not evenly out of politeness.
//   - referenceArchitecture is for the grader's judgment, not an answer key. Write
//     it thoroughly (it calibrates the bar), and mention alternatives that are
//     equally valid where you know them.
// ─────────────────────────────────────────────────────────────────────────────

import type { Problem } from "./types";

export const templateProblem: Problem = {
  id: "kebab-case-id",
  title: "Design a …",
  // One line for the index. What's the actual tension in this problem?
  blurb: "",
  prompt:
    "The problem as an interviewer would say it out loud — concrete, one paragraph, no hints.",
  requirements: [
    "What the system must do (functional)",
    "The constraint that makes it interesting",
  ],
  // Numbers specific enough to force real capacity thinking, and to make one
  // approach clearly wrong.
  scale: "",
  referenceArchitecture:
    "One valid solution, in enough depth to calibrate the grader: the components, why they're there, the capacity math, and where the real difficulty is. Name equally-valid alternatives where they exist — it teaches the grader that this is a solution, not the solution.",
  rubric: [
    {
      key: "",
      title: "",
      weight: 25,
      criteria:
        "The property a strong answer demonstrates. Mechanism-agnostic. Include what separates a great answer from an adequate one.",
    },
    // …weights must sum to 100
  ],
  seniorAdditions: [
    "What a senior adds on top of a merely passing answer — the thing that makes an interviewer sit up",
  ],
  followUps: [
    "The question that exposes whether they actually understand their own design",
  ],
};
