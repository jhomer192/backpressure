import type { Problem } from "./types";

export const adClickAggregator: Problem = {
  id: "ad-click-aggregator",
  title: "Design an ad click aggregator",
  blurb:
    "Count millions of click events per second, exactly once, while late and out-of-order events keep arriving.",
  prompt:
    "Design the system behind an ad platform's click analytics. Every time a user clicks an ad, an event is generated. Advertisers need near-real-time counts of clicks per ad (for dashboards and budget pacing), and finance needs numbers that are eventually exactly right (for billing). Events pour in at very high volume, they can be duplicated by the delivery layer, and some arrive seconds or minutes late.",
  requirements: [
    "Ingest a firehose of click events without dropping them",
    "Produce aggregated click counts per ad over time windows",
    "Serve near-real-time counts and eventually-authoritative counts",
    "Count each real click exactly once despite duplicates and retries",
    "Tolerate late and out-of-order events without corrupting totals",
  ],
  scale:
    "Millions of click events/sec at peak (~hundreds of MB/sec), a few ad_ids taking a large share of traffic, late events arriving seconds to minutes after the click.",
  referenceArchitecture:
    "Ad servers / SDKs emit click events to a stateless ingestion tier behind a load balancer, which writes them to a partitioned, durable log (e.g. Kafka/Kinesis) keyed by ad_id so all events for a key land on one partition and are ordered per key. A stream processor (e.g. Flink/Spark Streaming) consumes partitions and aggregates counts into tumbling or sliding windows keyed by (ad_id, window), using event-time with watermarks to admit late events inside an allowed-lateness bound and emit corrections after. Exactly-once counting comes from either idempotent writes keyed on a deterministic event_id (dedup within a window) or transactional sink+offset commits. A fast store (OLAP/KV) serves the near-real-time numbers; a slower batch job reprocesses the same retained raw log to produce the authoritative, fully-corrected totals (lambda) — or a single replayable stream over a long-retention log serves both (kappa). Capacity: millions/sec × ~100 bytes is hundreds of MB/sec, so partition count is sized to per-partition throughput and pre-aggregation/combiners cut cardinality before the sink. The real difficulty is exactly-once plus late/out-of-order under an at-least-once transport. Equally valid: kappa with one Flink job over a retained log, or a warehouse (BigQuery/Snowflake) as the batch correction path.",
  rubric: [
    {
      key: "ingestion",
      title: "Ingestion & throughput",
      weight: 20,
      criteria:
        "The design absorbs millions of events/sec without loss: events land in a durable, partitioned buffer that decouples producers from processing, the partitioning preserves per-key ordering, and the candidate sizes shards/partitions to real per-unit throughput rather than assuming one consumer keeps up.",
    },
    {
      key: "windowing",
      title: "Windowing & aggregation",
      weight: 25,
      criteria:
        "Counts are aggregated over well-defined time windows (tumbling/sliding) keyed by the ad, and the write volume hitting the serving store is bounded well below the raw event rate (by any mechanism — pre-aggregation / combiners collapsing many events into per-(ad, window) deltas before the sink). The candidate distinguishes event-time from processing-time and can explain concretely how a window closes and emits a result.",
    },
    {
      key: "exactly-once",
      title: "Exactly-once & late/out-of-order",
      weight: 30,
      criteria:
        "Totals are not corrupted by duplicate deliveries or events that arrive after their window closed: dedup keyed on a stable event identity by any mechanism, a bounded lateness/watermark policy that still admits stragglers, and an honest account of exactly what gets dropped versus corrected — this is where a great answer separates from an adequate one.",
    },
    {
      key: "dual-path",
      title: "Real-time vs. authoritative path",
      weight: 25,
      criteria:
        "A fast approximate path and a slower authoritative path coexist and reconcile: the candidate explains how corrected batch numbers supersede real-time estimates without double counting, and can justify lambda versus a single replayable stream (kappa) for their case.",
    },
  ],
  seniorAdditions: [
    "Backpressure / producer buffering so a downstream slowdown doesn't drop events at the edge",
    "Hot-partition mitigation for a celebrity ad_id that takes a large share of the traffic (key salting, sub-partitioning)",
    "Fraud / invalid-click filtering as an explicit pipeline stage before billing counts",
    "Full-replay from the retained log to rebuild all state after an aggregation-logic bug",
    "Monitoring watermark/consumer lag as the real SLA on 'how real-time is real-time'",
  ],
  followUps: [
    "An event for a window that closed an hour ago arrives now — what happens to the number a client already saw?",
    "Your transport is at-least-once. Walk me through the exact point a duplicate could be counted and how you stop it.",
    "One ad_id gets 40% of all clicks — what breaks in your partitioning and how do you fix it?",
    "How far behind real time is your 'real-time' number, and what determines that lag?",
    "How do you rebuild every count from scratch after you discover a bug in your aggregation logic?",
  ],
};
