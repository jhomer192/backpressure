import type { Problem } from "./types";

export const leaderboard: Problem = {
  id: "leaderboard",
  title: "Design a gaming leaderboard",
  blurb:
    "Top-k is the easy half; returning any one player's exact rank among 100M, live, is the problem.",
  prompt:
    "Design a leaderboard for a popular online game. It ranks players by score. The game needs two things: show the global top 10, and — for any individual player — show their exact rank and percentile, like 'you're #4,192,050 of 100 million, top 4%.' Scores update constantly as people play, and a player's own rank has to feel live when they open the screen. You also need daily and weekly boards, not just all-time. Walk me through the data structures and how a single player's rank query stays fast at this scale.",
  requirements: [
    "Return the global top-k (e.g. top 10 or top 100) efficiently",
    "Return an arbitrary player's exact rank and percentile — not just the top of the board",
    "Ingest frequent score updates and reflect them in rankings with low latency",
    "Support time-windowed boards (daily, weekly) alongside the all-time board",
    "The hard part: top-k is trivial, but computing where one specific player sits among 100 million on every profile view is where the naive approach dies",
  ],
  scale:
    "100M+ players; frequent score updates (tens of thousands per second at peak); rank/percentile lookups on nearly every profile and post-match screen; daily/weekly windows that must roll over cleanly",
  referenceArchitecture:
    "Store scores in a structure that keeps them ordered and, critically, answers 'how many players outrank score X' cheaply — because that count IS the rank. A sorted set backed by a skip list / balanced tree (e.g. Redis ZSET) gives O(log n) insert/update and O(log n) rank-by-member, and top-k is a trivial range read off the same structure. The naive alternative — SELECT COUNT(*) WHERE score > X on a SQL table per profile view — is correct but is an O(n) scan over 100M rows on every lookup and collapses under the read volume; that's the trap the problem is built to expose. At 100M members a single sorted set is memory-heavy and a single-node hot spot, so shard: partition players across N shards, each maintaining its own local sorted set. Top-k becomes a k-way merge of each shard's local top-k. A cross-shard exact rank means summing, across all shards, the count of members outranking the query score — parallel O(log n) per shard, then aggregate. For 100M players even that fan-out can be reduced by maintaining a coarse score histogram (buckets of score → population); a player's rank ≈ (sum of populations in higher buckets) + their position within their own bucket, turning most of the query into a bucket lookup and only resolving the tail precisely. Updates flow through this on write: apply the new score to the member's shard (and histogram bucket), which is O(log n); at tens of thousands of writes/sec that's fine sharded, and updates can be coalesced/debounced since a player's absolute rank rarely needs to be exact to the integer in real time. Time windows are separate sorted sets keyed by window (leaderboard:daily:2026-07-16) with a TTL, written to in parallel with the all-time set; rollover is just starting a new key. Capacity: the whole point is that rank must be O(log n)-ish, not O(n) — with a histogram, common-case rank is O(buckets). Equally valid: exact ZSET rank without the histogram if fan-out is acceptable; approximate percentile from the histogram alone when 'top 4%' is good enough and exact integer rank isn't required; a durable store of record (SQL/KV) as the source of truth with the sorted structure as a derived, rebuildable index. What must be true is that a single player's rank never requires scanning the population, and that top-k and arbitrary-rank come from the same ordered state.",
  rubric: [
    {
      key: "rank-query",
      title: "Arbitrary-player rank & percentile efficiency",
      weight: 35,
      criteria:
        "Recognizes that the hard query is one player's exact rank among all others — not top-k — and that the answer is fundamentally 'count how many outrank this score,' which must be sub-linear. Chooses a structure that yields rank in roughly logarithmic time (or an approximate rank/percentile via score bucketing) and explicitly rejects the count-all-higher-scores-per-view scan as O(n) death at 100M. A great answer separates 'exact integer rank' from 'good-enough percentile' and picks the cheapest mechanism the requirement actually needs; an adequate one nails top-k but hand-waves how a mid-pack player's rank is computed.",
    },
    {
      key: "sharding-scale",
      title: "Sharding & scaling the ranking",
      weight: 25,
      criteria:
        "Acknowledges that 100M ranked members don't fit or perform on one node and shards the ordered state, then shows that both queries still work across shards: top-k as a merge of per-shard top-k, and a global rank as an aggregation of per-shard counts (or via a shared coarse histogram). A strong answer reasons about the cost of the cross-shard fan-out for rank and how to bound it — the fan-out for an exact rank scales with the shard count, not with the 100M population, which is the whole point — distinguishing someone who's thought through distributed ranking from someone who assumes a single magic sorted set.",
    },
    {
      key: "update-path",
      title: "Score-update ingestion & write throughput",
      weight: 20,
      criteria:
        "Handles frequent updates as ordered mutations (log-time upsert into the ranked structure) rather than rebuilds, and sizes the write path against the stated update rate. A strong answer recognizes that absolute rank need not be integer-exact in real time, so updates can be batched/coalesced and rank reads can tolerate slight staleness — an explicit consistency/latency tradeoff — rather than assuming every score change must instantly re-rank 100M players.",
    },
    {
      key: "time-windows",
      title: "Time-windowed boards & operations",
      weight: 20,
      criteria:
        "Daily/weekly boards are maintained as independent windowed rankings (keyed/partitioned by window with expiry) written alongside the all-time board, so rollover is clean and old windows age out without a migration. A strong answer keeps a durable source of truth so the fast ranking index can be rebuilt after a node loss, and reasons about the extra write amplification of maintaining several windows at once. Distinguished by treating window rollover and recovery as first-class, not an afterthought.",
    },
  ],
  seniorAdditions: [
    "A coarse score histogram / percentile sketch so the common 'you're in the top X%' answer is a bucket lookup, reserving exact O(log n) rank for when the integer is truly needed",
    "Debouncing/coalescing high-frequency score updates and serving slightly stale ranks from a read replica or cache, with an explicit statement of the staleness bound",
    "A durable store of record with the sorted structure as a derived, rebuildable index, plus a plan to reconstruct a shard's ranking after failure",
    "Handling ties and tie-breaking deterministically (score + timestamp), and defending against score-inflation cheating/abuse before it pollutes the board",
    "Hot-key protection for the top of the board (everyone reads top-10) via caching/CDN, distinct from the personalized rank path which can't be shared across users",
  ],
  followUps: [
    "A player opens their profile — walk me through computing 'rank #4,192,050 of 100M' without scanning 100 million rows.",
    "You've sharded scores across 50 nodes. How do you now answer one player's global rank?",
    "Does the rank shown have to be exact to the integer, or is 'top 4%' enough — and how does that answer change your design?",
    "Tens of thousands of score updates per second land on a hot region of the board. What breaks and how do you absorb it?",
    "The weekly board resets Monday at midnight. How does rollover work, and what happens to in-flight updates at the boundary?",
  ],
};
