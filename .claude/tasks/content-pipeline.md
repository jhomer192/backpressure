# Scalable rubric authoring + calibration

## The insight driving this (Jack, 2026-07-15)
> "in theory a completely alternative design should be fine"

A rubric that rewards *resembling the reference architecture* is a broken rubric. The
product's whole claim is that the score means something — that dies the moment a
candidate who solved it a different, valid way gets marked down for not drawing my
boxes. So:

- Rubric criteria must describe **properties the design achieves**, not **components it
  contains**. Not "has a Redis cache" but "the hot read path avoids durable storage for
  popular keys, by any mechanism".
- The grader must be told explicitly the reference is ONE valid solution, not an answer
  key, and that divergence is not a defect.
- And we must *prove* it, not hope: the calibration set includes a deliberately
  unconventional-but-correct design that shares almost nothing with the reference. If
  it doesn't pass, the rubric is grading resemblance and it's a bug.

## Parts

### 1. Grading philosophy (highest leverage, one file)
`lib/prompts.ts` — teach the grader: reference = one valid answer; grade whether the
design satisfies each dimension's property and whether the reasoning holds; never
penalize a different-but-sound architecture; a novel approach that meets the bar scores
full marks. Same idea for the interviewer (don't steer them toward the reference).

### 2. Structure: template + validator (no new deps)
- `lib/problems/_template.ts` — copy-me file, with comments on writing property-based
  criteria. Not exported from the barrel.
- `lib/problems/schema.ts` — hand-rolled validation (zod would be a dep for ~40 lines):
  weights sum to 100, >=2 dimensions, unique rubric keys, unique ids, required fields
  non-empty, reference architecture substantial.
- `npm run check-content` — fails loudly on a bad problem. Cheap, runs without a key.

### 3. Calibration harness ("is this rubric any good?")
- `lib/calibration/<problem>.ts` — golden cases per problem, each a real (graph,
  transcript) pair plus an expected score band and an authored rationale:
  - `conventional` — a strong answer near the reference → expect pass, high
  - `alternative` — strong, valid, deliberately *unlike* the reference → expect pass
  - `mediocre` — plausible but shallow → expect middle band, no pass
  - `garbage` — buzzwords, no reasoning → expect low, no pass
- `scripts/calibrate.ts` — runs each case through the REAL grader and asserts the band.
  Must share the submission-building code with `/api/review` (extract
  `buildSubmission()`), or it isn't testing the real path.
- `npm run calibrate [problemId]` — prints a table, exits non-zero on a miss.
- Needs `tsx` (devDep) to run TS scripts, and an `ANTHROPIC_API_KEY` to actually run.

## Adding a problem, after this
1. `cp lib/problems/_template.ts lib/problems/<id>.ts`, write it.
2. Add to `lib/problems/index.ts`.
3. `npm run check-content` — structure.
4. Write golden cases incl. an alternative design; `npm run calibrate <id>` — quality.

## Verify
- `npm run check-content` catches a deliberately broken problem (weights = 95).
- tsc + eslint + build clean.
- `npm run calibrate` — BLOCKED: needs a real ANTHROPIC_API_KEY. Build it, be honest
  that it is unrun until Jack provides one.
