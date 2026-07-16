# Backpressure — plan

Free, open-source system design interview practice. Made for the love of the game —
no paywall, no accounts, no billing. It runs on the user's own Claude Code login, so
running it costs nothing beyond the Claude plan they already have.

> **History:** this started as a paid-from-day-one product ($50/mo, Supabase + Stripe
> hard paywall). That was dropped on 2026-07-15 — the whole thing is a local
> bring-your-own-Claude app now, so a paywall on content that ships inside the clone
> made no sense. The auth/billing machinery was never built; the pivot removed the
> pricing page and planning for it.

## What it is
- Draw an architecture on a blank Lucidchart-style canvas (you name every box — the
  labels are the entire signal the model gets).
- An AI interviewer (Haiku) reads the diagram and pushes on its weakest part, one
  question at a time.
- On submit, a grader (Sonnet) returns a scored verdict against an authored rubric.

## Stack
- **Next.js 16 (App Router) + TypeScript + Tailwind 4** — one app, UI + API routes.
- **@xyflow/react** — the canvas; node/edge JSON is the structured graph.
- **Claude, via the Agent SDK** — runs against the user's own Claude Code login by
  default (`lib/llm/`, swappable behind `LlmProvider`). No key required to self-host.

## The moat is the content
`lib/problems/` — one authored file per problem: prompt, requirements, scale, a
reference architecture, weighted rubric dimensions, senior additions, follow-ups.

Rubric criteria describe **properties the design achieves**, never **components it
contains** — so a completely different but valid architecture scores full marks. This
is enforced:
- `lib/problems/schema.ts` + `npm run check-content` — structure (weights sum to 100,
  required fields, warns on tech names in criteria). No API key needed.
- `lib/calibration/` + `npm run calibrate` — golden answers run through the real
  grader, including an `alternative` design that must pass. (Needs Claude auth.)

## Status
- **Core loop** — canvas → interviewer → scored verdict — built, pushed, and verified
  end-to-end live (a full new-user run scored a thin design 29/100 correctly).
- **Bring-your-own-Claude** — verified in a production build with zero config.
- **Content** — expanding from the first 4 problems toward ~50 popular ones, authored
  by subagents against the template + calibration discipline.

## Next
- Author the big problem library (see `docs/PROBLEMS.md` for the target list).
- Calibration sets for the new problems (needs Claude auth to run).
- Two known loose ends: edge-drawing on the canvas is unverified (handle-overlap), and
  the interviewer sometimes ignores the "2–4 sentences, one question" concision rule.
