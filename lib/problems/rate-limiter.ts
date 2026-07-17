import type { Problem } from "./types";

export const rateLimiter: Problem = {
  id: "rate-limiter",
  title: "Design a distributed rate limiter",
  blurb: "Pick an algorithm, then survive sharing the counter across every edge node.",
  prompt:
    "Design a rate limiter for a public API gateway. It must decide, for every incoming request, whether to allow it or reject it with 429 — enforcing per-API-key limits like '1,000 requests per minute'. The gateway runs as many instances across several regions.",
  requirements: [
    "Enforce per-API-key limits (different keys have different tiers)",
    "Add minimal latency to every request — this is on the hot path for 100% of traffic",
    "Limits must hold across all gateway instances, not per-instance",
    "Rejected clients should be told when they can retry",
  ],
  scale: "~1M requests/sec across ~500 gateway instances in 3 regions; ~10M distinct API keys",
  referenceArchitecture:
    "Each gateway instance checks a limit before forwarding a request. The core choice is the algorithm: fixed window (cheap, but allows a 2x burst across the window boundary), sliding window log (exact, but stores every timestamp — too much memory at this scale), sliding window counter (a weighted blend of current+previous window — the usual sweet spot), or token bucket (allows controlled bursts, natural fit for API tiers). State lives in a shared fast store (e.g. Redis) keyed by API key + window, updated with an atomic increment or a Lua script so concurrent gateways don't race; INCR + EXPIRE is the canonical primitive. At 1M req/s a synchronous round-trip per request to a central store is the danger: the strong answer either shards the counter store by key, and/or keeps a local in-memory allowance per instance that is periodically reconciled with the shared store — trading exactness for latency. Rejections return 429 with Retry-After / X-RateLimit-* headers. Cross-region strictness is a deliberate trade-off: strict global limits mean cross-region latency, so most designs enforce per-region limits (key's quota divided by region, or approximate eventual sync). Equally valid: routing all requests for a given key to one owning node so its counter is local and uncontended (trading a routing hop and hot-key risk for exactness); a gossip- or CRDT-based approximate global count that each region converges toward; or purely local token buckets with no shared state at all when approximate per-instance limiting is acceptable. What must be true is a defended position on where the count lives and what the round-trip — or its absence — costs at 1M req/s.",
  rubric: [
    {
      key: "algorithm",
      title: "Algorithm choice",
      weight: 25,
      criteria:
        "Names a concrete algorithm (token bucket, sliding window counter, fixed window, leaky bucket) and justifies it against the alternatives. Understands the failure mode of the one they rejected — especially fixed window's boundary burst and sliding window log's memory cost. Bonus for matching token bucket to burst-tolerant API tiers.",
    },
    {
      key: "distributed-state",
      title: "Distributed counter state",
      weight: 30,
      criteria:
        "Recognizes that per-instance counters do not enforce a global limit, and shares the counting state across instances by some mechanism. Concurrent updates from many gateways are made safe against a read-then-write race — an atomic increment, a server-side script/transaction, or compare-and-swap — rather than losing updates under contention. Shards or partitions the state by key instead of assuming one node absorbs 10M keys at 1M req/s. Any shared-state mechanism counts; what fails is a design where two gateways can each read, decide 'under limit,' and both allow past the cap.",
    },
    {
      key: "hot-path-latency",
      title: "Hot-path latency",
      weight: 25,
      criteria:
        "Treats the check as blocking 100% of traffic and reasons about what a per-request round-trip to shared state actually costs at this volume. Proposes something concrete — a local allowance reconciled periodically, batched or async sync, co-located state — and names the accuracy trade-off it buys. Any mechanism counts; what must not happen is silently assuming a call to a central store is free at 1M req/s.",
    },
    {
      key: "failure-tradeoffs",
      title: "Failure modes & trade-offs",
      weight: 20,
      criteria:
        "Answers what happens when the counter store is down — fail open (availability, risk abuse) vs fail closed (safety, risk outage) — and picks a side with a reason. Addresses the client contract (429 + Retry-After) and the multi-region strictness trade-off rather than hand-waving 'it's global'.",
    },
  ],
  seniorAdditions: [
    "Local token allowance per instance reconciled asynchronously with the shared store — bounded inaccuracy in exchange for no round-trip on the hot path",
    "An explicit fail-open policy with a circuit breaker, so a Redis outage degrades to unlimited rather than to a total API outage",
    "Per-region quota division instead of a strict global counter, avoiding cross-region latency on every check",
    "Hot-key protection for the one abusive key hammering a single counter shard",
    "Tiered / hierarchical limits (per-key, per-endpoint, per-IP) and a kill switch for abusive keys",
  ],
  followUps: [
    "Two gateway instances read the same counter at the same millisecond. Walk me through what happens.",
    "Your Redis cluster goes down. Do you allow every request or reject every request? Defend it.",
    "A client sends 1,000 requests in the last second of one minute and 1,000 in the first second of the next. Did you honor '1,000 per minute'?",
    "How would you enforce a strict global limit across 3 regions, and what does it cost you?",
  ],
};
