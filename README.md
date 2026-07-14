# Backpressure

A paid system-design mock-interview tool. Draw your architecture on a canvas, get
critiqued by an AI interviewer tied to specific components, and receive a scored
verdict — *"would I pass?"* — before a real interviewer tells you.

> Working name. The moat is the per-problem **rubric content** + the scored verdict,
> not the model. See `.claude/plans/` in the parent Claude session for the full build plan.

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
The canvas lives at `/app`.

## Build phases
- **P0** repo + scaffold ✓
- **P1** canvas MVP (draw architecture) ← current
- **P2** LLM critique + scored verdict
- **P3** auth + hard paywall (Supabase + Stripe)
- **P4** content (rubrics) + polish
- **P5** deploy (Vercel + Stripe)

## Cost model
Rubric is prompt-cached; chat runs on Haiku, the verdict on Sonnet → ~$0.10–0.15 per
full practice session, single-digit % of a subscription.
