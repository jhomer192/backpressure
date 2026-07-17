import type { Problem } from "./types";

export const distributedCounter: Problem = {
  id: "distributed-counter",
  title: "Design a distributed counter (view/like counts)",
  blurb:
    "One row can't take millions of increments a second — so how do you count a viral item without lying about the total?",
  prompt:
    "Design the counting layer behind view counts and like counts. Every time someone watches a video or likes a post, a counter goes up, and we display the current total. Most items are cold, but a few are viral and take an enormous, concentrated write load on a single item. Tell me how increments are absorbed, how the displayed total is produced, and what guarantees you're willing to make about how accurate that number is.",
  requirements: [
    "Increment a per-item counter on every view/like event",
    "Serve the current total for an item quickly on read",
    "Absorb an extreme write rate concentrated on a single hot item without dropping to a crawl",
    "State clearly whether the displayed count is exact or approximate, and why that's acceptable",
    "Avoid double-counting where it actually matters (e.g. likes are idempotent per user; views may tolerate slop)",
  ],
  scale:
    "Billions of increments/day across all items; a single viral item can take millions of increments/sec for minutes; reads of the total are far more frequent than any individual item's writes",
  referenceArchitecture:
    "A single logical counter cannot be a single physical row — concentrated writes serialize on it and it becomes the bottleneck. The core move is to spread one logical counter across many shards (N sub-counters, e.g. per-region or per-writer-node), each taking a slice of the increments with no cross-shard coordination on the write path; the displayed total is the fan-in sum of the shards, computed and cached on read. Even that is usually fronted by write-side aggregation: writers buffer increments in memory and flush deltas periodically (add 5,000, not +1 five thousand times), trading a small durability/freshness window for a massive drop in write amplification. This makes the displayed count intentionally approximate and eventually-consistent — a few seconds stale, possibly losing the last unflushed buffer on a crash — which is fine for view counts. Where correctness matters (likes must be idempotent per user, not just +1), you need a dedupe key (has this user already liked?) which is a set-membership problem, not a pure counter, and is kept separate from the fast increment path. Reads are served from a cached rolled-up total with a short TTL so the viral item's read fan-out doesn't re-sum shards on every request. Capacity: millions/sec on one item is only survivable if each increment does not hit durable storage synchronously — batching + sharding turns it into a manageable number of aggregated writes. Equally valid: probabilistic structures (HyperLogLog) when you need unique counts approximately; an append-only event log summed asynchronously; or CRDT counters (grow-only / PN) that merge shard state — the property that matters is no single-row contention and an explicit accuracy contract. The hard parts are absorbing the hot-item write storm and being honest about exactly how wrong the number can be.",
  rubric: [
    {
      key: "write-contention",
      title: "Absorbing write scale without contention",
      weight: 35,
      criteria:
        "The candidate recognizes a single row/key can't take millions of increments/sec and spreads one logical count across many independent shards and/or buffers-and-aggregates writes so increments don't each hit durable storage synchronously. The design has no single point every increment must serialize through. A great answer quantifies the write-amplification reduction — naming the shard count and/or the flush window / batch size that turns millions of raw increments into a manageable rate of aggregated durable writes — rather than just saying 'shard it.'",
    },
    {
      key: "accuracy-contract",
      title: "Exact-vs-approximate contract & durability",
      weight: 25,
      criteria:
        "There is an explicit, defended statement of how accurate the displayed number is: what staleness is tolerated, and what's lost when a buffering node crashes before flushing. The candidate matches the guarantee to the use case (views can be approximate; a payment count cannot) rather than silently assuming exactness or silently accepting loss.",
    },
    {
      key: "read-aggregation",
      title: "Read-path aggregation & freshness",
      weight: 20,
      criteria:
        "Producing the total is a fan-in of the shards that is cached/rolled-up rather than re-summed on every read, so a viral item's heavy read traffic doesn't melt the read path, with a stated freshness bound. The candidate reasons about the read:write skew and doesn't let reads become the new bottleneck.",
    },
    {
      key: "hot-item-dedup",
      title: "Hot-item handling & correct counting",
      weight: 20,
      criteria:
        "Handles the pathological hot item as a first-class case (adaptive shard count / dynamic split, not a fixed scheme that leaves it hot), and separates 'count events' from 'count uniques' — idempotent per-user likes need a dedupe/membership mechanism distinct from the raw increment path, so a double-tap or a retry doesn't inflate the number.",
    },
  ],
  seniorAdditions: [
    "Dynamic re-sharding: a counter that heats up gets more shards automatically and cold ones collapse, so shard count follows load instead of being provisioned for the worst case everywhere",
    "Idempotent increments via event IDs so at-least-once delivery from the write pipeline doesn't over-count",
    "Approximate-unique structures (e.g. HyperLogLog) when the product wants unique viewers, not raw hits, at a fraction of the storage",
    "A durable event log as the source of truth so the fast cached counter can be rebuilt/reconciled after a crash",
    "Tiered treatment: cold items use a cheap single row, only hot items pay for the sharded/buffered machinery",
  ],
  followUps: [
    "Your writers buffer increments in memory and one crashes with 40,000 unflushed. What did the user see, and does it matter?",
    "A user double-taps like, then the client retries the request on a timeout. How many likes did they cast, and how do you know?",
    "You sharded into 100 sub-counters. Now one item is 1000x hotter than you provisioned for. What do you do without a redeploy?",
    "Reads of the total are 100x the writes for a viral item. Where's the bottleneck now, and how stale is the number you show?",
    "Product says the like count must be exact and consistent with who's in the likers list. How does your design change?",
  ],
};
