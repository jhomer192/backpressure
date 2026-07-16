# P4 — Content + problem selection

## Why
P3 (auth + paywall) is blocked on Jack's Supabase/Stripe keys. P4 content is unblocked
and is the actual moat: authored rubrics, not the model. Ship 3 more problems + a way
to pick one.

## Scope (this pass)
1. **Split `lib/problems.ts` → `lib/problems/`** — one file per problem + `index.ts`
   re-exporting `Problem`, `RubricDimension`, `PROBLEMS`, `getProblem`. Import path
   `@/lib/problems` stays identical, so routes/components don't change.
2. **Author 3 new problems**, each with the full asset (prompt, requirements, scale,
   referenceArchitecture, 4 weighted rubric dimensions summing to 100, seniorAdditions,
   followUps). Chosen for *distinct* muscles, not four cache-and-shard clones:
   - `rate-limiter` — algorithm choice + distributed counter state
   - `news-feed` — the fan-out-on-write vs on-read trade-off
   - `chat` — stateful realtime connections, delivery/ordering semantics
3. **Problem selection** — `/app` becomes an index listing problems; `/app/[problemId]`
   is the workspace. API routes already take `problemId` and `getProblem()` it, so no
   backend change. Unknown id → `notFound()`.
4. **Landing page** points at `/app`.

## Out of scope (blocked / later)
- Saving attempts to `attempts` table — needs Supabase (P3).
- Pricing page wiring — needs Stripe (P3).

## Verify
- `tsc --noEmit`, `eslint`, `next build` clean.
- Playwright: `/app` lists 4 problems → click one → canvas + interviewer render for
  *that* problem → bad id 404s.
- Rubric weights sum to 100 per problem (assert in a unit check or by inspection).
