import type { Problem } from "./types";

export const typeaheadSuggestions: Problem = {
  id: "typeahead-suggestions",
  title: "Design search autocomplete",
  blurb:
    "Top-k suggestions per keystroke in under 100ms — while trending terms stay fresh without a rebuild.",
  prompt:
    "Design search autocomplete — the dropdown that suggests completions as a user types into a search box. After each keystroke, we return the top few suggestions for what they've typed so far, ordered by popularity, and it has to feel instant. Popular and newly-trending queries should surface; if some event makes a phrase blow up, it should start appearing in suggestions quickly, without us rebuilding everything from scratch. Design the system that serves the suggestions and the pipeline that decides what to suggest.",
  requirements: [
    "Return top-k suggestions for a prefix on every keystroke, ranked by popularity",
    "Suggestions feel instant (sub-100ms end-to-end)",
    "Popularity is learned from what people actually search",
    "Newly trending/fresh terms appear without a full index rebuild",
    "Constraint: ~100k QPS of prefix lookups within a p99 latency budget under 100ms",
  ],
  scale:
    "~100k QPS of prefix queries, hundreds of millions of distinct queries in the corpus, top ~5 suggestions per prefix",
  referenceArchitecture:
    "The read path is precompute-heavy: build a prefix structure (a trie, or a sorted table keyed by prefix) where each prefix node stores its precomputed top-k completions, so a lookup is a single short walk or one key fetch with no ranking at query time. This structure is served from memory on a fleet of stateless nodes, sharded by prefix range, and fronted by aggressive short-TTL caching (a small set of prefixes dominates traffic). The ranking pipeline runs out of band: query events flow into a stream, get aggregated into query→count over sliding windows, and a builder job periodically materializes the top-k for each prefix from those counts and publishes a new snapshot the serving fleet atomically loads. Freshness is the central tension: a full rebuild is too slow for trending terms, so layer a fast path — a streaming aggregator maintains recent counts (last minutes/hours) and either merges a small 'trending' overlay into serving or does bounded incremental updates to hot prefixes, so a blowing-up phrase surfaces in minutes without waiting for the next full snapshot. Capacity: 100k QPS × sub-100ms means the answer must be essentially precomputed and in memory; the corpus (hundreds of millions of queries) fits sharded across nodes, and long-tail prefixes are rare so caching the head covers most traffic. Debouncing on the client keeps literally-every-keystroke off the backend. Equally valid: a search engine's completion suggester over an FST, a ternary search tree instead of a plain trie, and personalization/context added as a re-rank on top of the popularity base.",
  rubric: [
    {
      key: "prefix-topk-structure",
      title: "Prefix structure & top-k precompute",
      weight: 30,
      criteria:
        "Suggestions are served from a precomputed, prefix-indexed structure so a query is a lookup or short walk, not a ranking computation — top-k per prefix is materialized ahead of time. The candidate reasons about the structure's memory footprint and why query-time ranking would blow the latency budget.",
    },
    {
      key: "read-latency-scale",
      title: "Read latency at scale",
      weight: 25,
      criteria:
        "The serving path meets the latency budget at 100k QPS by keeping answers in memory, sharding the keyspace, and caching the heavily-skewed head of prefixes. The candidate accounts for the traffic skew (few prefixes dominate) and where debouncing or edge caching removes load.",
    },
    {
      key: "popularity-pipeline",
      title: "Popularity aggregation",
      weight: 20,
      criteria:
        "Rankings are derived from observed search behavior via an out-of-band aggregation pipeline (streaming/batch counting of query frequency) kept off the serving path. The candidate can explain how counts become the top-k a prefix serves and how often that's refreshed.",
    },
    {
      key: "freshness-trending",
      title: "Freshness of trending terms",
      weight: 25,
      criteria:
        "Newly popular terms surface without a full rebuild — a fast or incremental path (streaming window, trending overlay, or bounded per-prefix update) updates hot prefixes between full snapshots. The candidate names the tension between refresh cost and freshness and picks a coherent point on it, and recognizes that one surging query bumps the top-k of every one of its prefixes, so the update path must bound that fan-up rather than recompute the corpus.",
    },
  ],
  seniorAdditions: [
    "Personalization/context re-ranking (history, locale, recent query) layered on the popularity base without breaking the budget",
    "Spell-correction / fuzzy prefix matching so a typo still yields useful suggestions",
    "Filtering of profanity, spam, PII, or freshly-toxic trending terms before they can surface",
    "Versioned snapshot rollout so the fleet swaps to a new index atomically and can roll back a bad build",
    "Multi-region serving with the index replicated to the edge, and measuring suggestion quality via CTR",
  ],
  followUps: [
    "Walk me through the exact work done between a keystroke and the returned suggestions. Where's the time spent?",
    "A news event makes a phrase explode in 10 minutes. Trace how it gets into suggestions — and how fast.",
    "Top-k per prefix is precomputed. What's the storage cost, and how do you avoid recomputing every prefix on each update?",
    "How would you add personalization without recomputing a per-user trie or blowing the 100ms budget?",
    "90% of traffic hits 1% of prefixes. How does that change your caching and sharding?",
  ],
};
