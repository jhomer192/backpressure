# Backpressure — build plan

> **Updates since this plan was written** (kept for the reasoning; a few decisions moved on):
> - **Canvas is Lucidchart-style with NO preset blocks.** Users type/name every component themselves; the node labels are the whole signal the LLM sees. The palette is a blank node + user-defined reusable blocks.
> - **LLM backend is the Claude Agent SDK by default**, behind a swappable `LlmProvider` interface (`lib/llm/`). Flip to the raw Messages API with `LLM_BACKEND=anthropic-api`. Both bill the pay-as-you-go `ANTHROPIC_API_KEY`; the Agent SDK subprocess has any OAuth token stripped so it can't bill a Max login.
> - **Price is $50/mo**, not the $20/mo written below (Jack's call, 2026-07-15). The cost math
>   only gets better: ~$0.10–0.15/session against a $50 sub. Price copy lives in `lib/pricing.ts`.
> - **Status:** P0–P2 built, verified, and pushed. P4 content done: 4 authored problems, the
>   problem picker at `/app`, and the landing + pricing pages. P3 (auth + paywall) is next and
>   needs Supabase + Stripe keys.

## Context
Jack wants a **paid-from-day-one** web app for practicing **system design interviews**: you
draw an architecture on a Lucidchart-style canvas, chat with an AI interviewer that critiques it
tied to specific nodes/edges, and get a **scored verdict** ("would I pass?") at the end. Decisions
already made this session:

- **Hard paywall** — must pay before using anything.
- **Billing** — Jack delegated the call. Pick: **monthly subscription, $20/mo**, cancel anytime via
  Stripe Customer Portal. Simplest correct Stripe path + recurring revenue. Entitlement is modeled as
  a flag/`access_until` so switching to a one-time "30-day crunch pass" later is a small change.
- **Name** — **Backpressure** (verified: no competing product/company; distinct from the live
  competitors ScaleDojo and Codemia). Private repo, brand can flex before public launch.
- **Moat** (from discussion): NOT the LLM. It's the **per-problem rubric content** (authored grading
  criteria + "what a senior would add" + likely follow-ups), the **scored-verdict** experience, and the
  **canvas→graph→node-anchored critique** workflow being 10x better than pasting into ChatGPT.
- **Cost control**: prompt-cache the rubric; **Haiku 4.5** for chat turns, **Sonnet 5** for the graded
  verdict (~$0.10–0.15/session, single-digit % of a $20 sub).

## Stack
- **Next.js 15 (App Router) + TypeScript + Tailwind** — one app (UI + API routes), deploy on Vercel.
- **@xyflow/react (React Flow)** — the canvas; gives node/edge JSON for free (that IS the "structured graph").
- **Supabase** — Postgres + Auth (users, entitlements, saved attempts).
- **Stripe** — Checkout (subscription mode) + webhook + Customer Portal.
- **Anthropic API** — server-side only. **Uses a real pay-as-you-go API key, NOT Jack's Max OAuth token**
  (commercial use). Haiku 4.5 for `/api/chat`, Sonnet 5 for `/api/review` (structured JSON verdict via
  `output_config.format`). Rubric goes in a cached system-prompt prefix.
- **Content** — rubrics as files in `content/problems/<id>/` (statement + reference components + rubric
  dimensions + senior-additions + follow-ups). This is the asset; ship 3–4 problems for v1.

## Data model (Supabase)
- `profiles`: `id` → `auth.users`, `stripe_customer_id`, `plan_status`, `access_until`.
- `attempts`: `id`, `user_id`, `problem_id`, `graph_json`, `transcript_json`, `verdict_json`, `score`, `created_at`.
- Row-level security so users only read their own rows; entitlement is checked **server-side** on every LLM route.

## Routes / pages
- Pages: `/` (landing + pricing, hard paywall), `/pricing`, Supabase auth pages, `/app` (canvas + chat + submit — gated).
- API: `POST /api/chat` (entitlement → Haiku, streamed critique), `POST /api/review` (entitlement → Sonnet structured
  verdict), `POST /api/stripe/checkout`, `POST /api/stripe/webhook` (flip entitlement), `POST /api/stripe/portal`.
- Paywall: server-side guard on `/app` and every LLM route — unpaid → redirect to `/pricing`. Never trust the client.

## Secrets (`.env.local`, gitignored)
`ANTHROPIC_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`. Jack provides keys; I scaffold with placeholders + `.env.example`.

## Build phases (execution order after approval)
- **P0 — Repo**: create **private** GitHub repo `backpressure` (owner `jhomer192`) at
  `/home/jack/Desktop/ProjectFiles/backpressure`, scaffold Next.js+TS+Tailwind, `.env.example`, README, first commit.
  Solo repo → commit straight to `main` (per Jack's convention), commit often.
- **P1 — Canvas MVP**: React Flow with a component palette (LB, API, cache, DB, queue, CDN, worker…), draggable typed
  nodes + directional edges, one hardcoded problem. Runs locally, no auth yet — proves the "aha."
- **P2 — LLM loop**: wire `/api/chat` (Haiku, rubric cached) + `/api/review` (Sonnet structured verdict) to the canvas;
  author the first full rubric. Node-anchored critique + scored verdict render.
- **P3 — Auth + hard paywall**: Supabase auth, Stripe subscription Checkout, webhook entitlement, gate `/app` + LLM routes.
- **P4 — Content + polish**: 3–4 problems with rubrics, landing/pricing page, save attempts to `attempts`.
- **P5 — Deploy**: Vercel + Stripe (test mode first → live), `stripe listen` for local webhook testing.

I'll start with **P0 + P1** right after approval and check in before wiring billing.

## Verification
- Local: `npm run dev`; drive the canvas with the **Playwright MCP** end-to-end — drag nodes, connect edges, run a chat
  turn, submit, confirm critique + scored verdict render.
- Payments: Stripe **test mode** → `stripe listen` forwards webhook → entitlement flips → `/app` unlocks. Confirm an
  unpaid account is redirected to `/pricing`.
- Quality gates: `tsc --noEmit`, lint, `next build` before declaring a phase done.
