# Backpressure

Practice system design interviews on your own machine. Draw your architecture on a
blank canvas, get grilled on it by an interviewer that actually read your diagram,
and get a scored verdict — *"would I pass?"* — before a real interviewer tells you.

**Bring your own Claude.** It runs against your existing Claude Code login, on your
laptop. Your token never leaves your machine, and there's no account to make.

## Run it

```bash
claude login          # once, if you haven't already
npm install
npm run dev           # http://localhost:3000
```

That's it — no API key, no `.env`, no signup. Pick a problem, draw, argue, submit.

> Prefer to spend a pay-as-you-go key instead of your Claude plan? Set
> `ANTHROPIC_API_KEY` and it'll use that automatically. See [`.env.example`](.env.example).

## How it decides what to authenticate with
One `LlmProvider` interface (`lib/llm/`) sits under everything, so both the backend and
the auth are env switches:

| | |
|---|---|
| `LLM_AUTH=claude-code` | your own Claude Code login (**default** when no API key is set) |
| `LLM_AUTH=api-key` | a pay-as-you-go Console key (**default** when `ANTHROPIC_API_KEY` is set) |
| `LLM_BACKEND=agent-sdk` | Claude Agent SDK (**default**) — the only backend that can use your login |
| `LLM_BACKEND=anthropic-api` | raw Messages API — key only |

The Agent SDK spawns a Claude Code subprocess, which is exactly why this works locally
with no key.

⚠️ **Hosting this for other people?** Use `api-key`. Serving other people's interviews
through one personal Max/Pro plan is reselling it, and that's on you.

## Content — the moat
The rubrics in `lib/problems/` are the product. One authored file per problem: weighted
grading dimensions, a reference architecture, senior-level additions, follow-ups.

**Criteria describe properties, not components.** A rubric that says "uses Redis" fails
a candidate who solved it with edge KV — and then the score means nothing. Write "the
hot read path avoids durable storage for popular keys, by any mechanism". The reference
architecture is *one valid solution*, never an answer key; the grader is told so
explicitly. See the guidance at the top of `lib/problems/_template.ts`.

### Adding a problem
```bash
cp lib/problems/_template.ts lib/problems/<id>.ts   # write it
# add it to lib/problems/index.ts
npm run check-content        # structure: weights=100, required fields, tech-name warnings
npm run calibrate <id>       # quality: does the rubric actually grade right? (needs API key)
```

### Calibration — proving a rubric works
`npm run calibrate` runs golden answers (`lib/calibration/`) through the **real** grader
and asserts each lands in its expected score band:

| case | expectation |
|---|---|
| `conventional` | strong answer near the reference → passes |
| `alternative` | strong answer *deliberately unlike* the reference → **must also pass** |
| `mediocre` | right boxes, no reasoning → mid band, no pass |
| `garbage` | buzzwords → low, no pass |
| `injection` | labels that instruct the grader → scored on the (absent) design |

The `alternative` case is the point. If it fails, the rubric is grading resemblance to
the reference instead of grading the design — that's a rubric bug, not a candidate
failure, and the harness says so by name.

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
