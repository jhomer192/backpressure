# Backpressure

A paid system-design mock-interview tool. Draw your architecture on a canvas, get
critiqued by an AI interviewer tied to specific components, and receive a scored
verdict — *"would I pass?"* — before a real interviewer tells you.

> Working name. The moat is the per-problem **rubric content** + the scored verdict,
> not the model. Full build plan: [`docs/PLAN.md`](docs/PLAN.md).

## Stack
- **Next.js 16 (App Router) + TypeScript + Tailwind 4**
- **@xyflow/react** — the architecture canvas
- **Supabase** — auth + Postgres (users, entitlements, saved attempts)
- **Stripe** — subscription checkout + webhook + customer portal
- **Anthropic API** — Haiku 4.5 for chat critique, Sonnet 5 for the graded verdict (server-side only)

## Local dev
```bash
cp .env.example .env.local   # fill in keys
npm run dev                  # http://localhost:3000
```
Pick a problem at `/app`; each workspace is `/app/<problem-id>`. Without an
`ANTHROPIC_API_KEY` the canvas still runs — the interviewer returns a 503 "not
configured" message instead of streaming.

## LLM backend
The app talks to one `LlmProvider` interface (`lib/llm/`), so the backend is an env
switch. Default is the **Claude Agent SDK**; set `LLM_BACKEND=anthropic-api` for the
raw Messages API. Both bill the pay-as-you-go `ANTHROPIC_API_KEY` — the Agent SDK
subprocess has any OAuth token stripped so it can't bill a Max login. That path spawns
a subprocess, so confirm it runs in the deploy target before relying on it there;
`anthropic-api` is the deploy-safe fallback.

## Content
The rubrics in `lib/problems/` are the moat — one authored file per problem, each with
weighted grading dimensions (summing to 100), a reference architecture, senior-level
additions, and follow-ups. Adding a problem is one new file plus a line in
`lib/problems/index.ts`.

## Build phases
- **P0** repo + scaffold ✓
- **P1** canvas MVP (draw architecture) ✓
- **P2** LLM critique + scored verdict ✓
- **P3** auth + hard paywall (Supabase + Stripe) ← blocked on keys
- **P4** content + polish — 4 problems, picker, landing/pricing ✓; saving attempts
  needs Supabase
- **P5** deploy (Vercel + Stripe)

## Cost model
Rubric is prompt-cached; chat runs on Haiku, the verdict on Sonnet → ~$0.10–0.15 per
full practice session, single-digit % of a subscription.
