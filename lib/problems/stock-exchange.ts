import type { Problem } from "./types";

export const stockExchange: Problem = {
  id: "stock-exchange",
  title: "Design a stock exchange (matching engine)",
  blurb:
    "A matching engine where correctness, fairness, microsecond latency, and perfect replayability all have to hold at once — and distributing it makes it worse, not better.",
  prompt:
    "Design the matching engine at the heart of a stock exchange. Orders to buy and sell a security stream in; the engine maintains an order book per symbol and matches buyers with sellers by strict price-time priority, emitting trades and book updates. It has to be fast — latency measured in microseconds and, just as important, predictable — fair to all participants, and it can never lose or reorder the sequence of orders, because that sequence is the legal record and must be recoverable exactly after a crash.",
  requirements: [
    "Maintain an order book per symbol and match by price-time priority (best price first, then earliest order)",
    "Support limit and market orders plus cancellations, and emit resulting trades and book updates",
    "Extremely low AND deterministic latency — the worst case matters as much as the average",
    "Guarantee fairness: no participant can jump the queue at a given price",
    "Durably record the exact order sequence and recover to the identical book state after a crash",
  ],
  scale:
    "Millions of orders per second at peak across symbols, latency budgets in single-digit microseconds, and jitter (tail latency) that must stay tight; zero tolerance for lost or reordered events",
  referenceArchitecture:
    "The core insight is that the matching engine is fastest and simplest as a single-threaded, in-memory deterministic state machine per symbol (or per shard of symbols) — not a distributed system. Orders arriving at gateways are funneled through a sequencer that stamps a total order and writes each order to a durable, append-only log BEFORE it reaches the matcher; the matcher then consumes that ordered stream. Because the matcher is a deterministic function of its input sequence, durability and recovery come almost for free: replay the log from the last snapshot to rebuild the exact book — no distributed consensus on the hot path. The order book itself is a data structure optimized for the two hot operations: find best bid/ask and insert/cancel at a price level — typically price levels held in a sorted/array-indexed structure with a FIFO queue of resting orders at each level, giving O(1) best-price access and preserving time priority. Determinism is engineered, not hoped for: pre-allocated memory (no GC pauses / no allocation on the hot path), no locks (single writer), no syscalls or disk I/O inside the match loop (the log write is handled by a separate stage, often via a lock-free ring buffer), CPU pinning and cache-friendly layout to crush jitter. Fairness falls out of strict price-time FIFO plus the single sequencer defining one true arrival order. Redundancy is achieved by replicating the input sequence to hot-standby matchers that replay the same log deterministically, so failover reconstructs identical state — not by sharing mutable state. Equally valid: sharding by symbol across engines with a per-symbol sequencer, a primary/backup replicated state machine, or an LMAX-Disruptor-style ring-buffer pipeline; the non-negotiables are single-writer determinism, a sequenced durable log, and no jitter sources in the match loop.",
  rubric: [
    {
      key: "latency-determinism",
      title: "Low & deterministic latency",
      weight: 30,
      criteria:
        "The design keeps the match loop in-memory and single-writer, and the candidate names concrete jitter sources they eliminate — allocation/GC pauses, locks/contention, disk or network I/O inside the loop — recognizing that predictable tail latency, not just average, is the goal and that distributing the hot path fights against it.",
    },
    {
      key: "durability-replay",
      title: "Sequencing, durability & replay",
      weight: 30,
      criteria:
        "Every order is assigned a total order and persisted to an append-only log before/independent of matching, and recovery is deterministic replay from a snapshot to reproduce the exact book — so durability doesn't require consensus on the hot path. The candidate treats the sequence itself as the source of truth rather than the in-memory book.",
    },
    {
      key: "matching-book",
      title: "Matching correctness & book structure",
      weight: 25,
      criteria:
        "The order book is a data structure tuned for the two hot operations — find best bid/ask and insert/cancel at a price level — with price levels held in a sorted or directly-indexed structure and a FIFO queue of resting orders at each level, giving fast best-price access while preserving time priority, rather than a scan over all orders per match. Limit, market, and cancel orders and partial fills are handled coherently (a partial fill leaves the remainder resting in its original time-priority position). A strong answer reasons about the cost of these operations at millions of orders/sec, not just their correctness.",
    },
    {
      key: "fairness-ops",
      title: "Fairness & failover",
      weight: 15,
      criteria:
        "Fairness rests on a single well-defined arrival order — one sequencer stamping the total order — combined with strict price-time FIFO, which is what actually closes queue-jumping: fairness is a consequence of the sequenced single-writer design, not a bolted-on policy. Failover to a standby preserves the exact sequence and reconstructs identical book state by deterministically replaying the same log, rather than sharing mutable state or risking lost/reordered events. A strong answer ties fairness and recoverability to the same root — the one true sequence — and can show how it lets you prove after the fact who was filled first.",
    },
  ],
  seniorAdditions: [
    "A lock-free ring buffer / disruptor pipeline separating gateway, sequencer, matcher, and log stages so persistence never stalls the match loop",
    "Hot-standby replicas that deterministically replay the sequenced input, giving sub-second failover with byte-identical book state",
    "Kernel-bypass networking (e.g. user-space NIC), CPU pinning, NUMA-aware layout, and busy-polling to shave and stabilize the tail",
    "Pre-open auction / opening-cross logic and explicit handling of self-trade prevention and price bands / circuit breakers",
    "A published, timestamped market-data feed derived from the same sequence, so what participants see is consistent with what matched",
  ],
  followUps: [
    "Your matcher crashes mid-match with a half-applied order. When it comes back, how do you know the book is exactly what it was, and not off by one order?",
    "Two orders for the same symbol arrive on two different gateways within 100 nanoseconds of each other. Which one is 'first', and who decides?",
    "Your average latency is 3µs but once a second it spikes to 2ms. Name three things that could cause that and how you'd kill each.",
    "Why not shard a single hot symbol across multiple threads to go faster? What breaks?",
    "A participant claims they were unfairly filled after someone who submitted later. How does your design let you prove exactly what happened and in what order?",
  ],
};
