# AI-lab problem set — expand 100 → 108

## Why
The library covers the classic FAANG canon well but is thin on the ML-systems /
AI-infra questions reported at Anthropic / OpenAI. `llm-inference-service` (serving),
`vector-search` (ANN index), and `recommendation-system` (offline/online split)
already exist — the new problems USE those as components, never re-derive them.

## The 8 new problems (all property-based rubrics, 4 dims, weights=100)
1. `rag-pipeline` — retrieval-augmented Q&A: ingest→chunk→embed→retrieve→rerank→
   assemble→generate w/ citations; grounding/hallucination; freshness/reindex; eval.
   (vector-search is a component; focus on the pipeline + grounding, not the index.)
2. `ml-training-platform` — distributed training / GPU cluster scheduler: gang
   scheduling, checkpointing, fault tolerance at thousands of GPUs, data loading,
   elasticity, straggler/failure recovery.
3. `feature-store` — offline/online parity (training-serving skew), point-in-time
   correctness on backfills, low-latency online reads, freshness.
4. `model-eval-platform` — eval suites + LLM-as-judge at scale, regression gates,
   offline vs online (A/B) eval, reproducibility/versioning of prompts+models+data.
5. `training-data-pipeline` — web-scale data curation: dedup (minhash/near-dup),
   quality filtering, decontamination, tokenize/shard, provenance. (web-crawler is a
   component; focus on dedup/quality/curation at scale.)
6. `annotation-platform` — human labeling / RLHF preference collection: task routing,
   rater agreement & quality, gold sets, adjudication, throughput.
7. `api-usage-metering` — per-token usage metering + billing: accurate high-volume
   event metering, idempotency, aggregation, quotas, billing correctness.
   (rate-limiter is a component; focus on metering accuracy + billing.)
8. `agent-orchestration` — LLM agent / tool-calling service: durable multi-step loop,
   long-run state, concurrency, timeouts/retries, sandboxed tool exec, cost/loop caps.

## Steps
1. [x] Study format (_template.ts, llm-inference-service.ts) + confirm no overlap.
2. [ ] Author 8 files via parallel subagents against _template.ts.
3. [ ] Wire imports + PROBLEMS array (new "AI platform" category block) in index.ts.
4. [ ] `npm run check-content` — weights=100, required fields, no tech-name criteria.
5. [ ] `npx tsc --noEmit`.
6. [ ] `npm run smoke <the 8 ids>` — all must pass (valid, 4-dim, discriminating).
7. [ ] Commit straight to main (solo repo), verbose no-attribution msg; push.
8. [ ] Update docs/PROBLEMS.md roster + project_backpressure memory.
