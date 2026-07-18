import type { Problem } from "./types";

export const apiUsageMetering: Problem = {
  id: "api-usage-metering",
  title: "Design an API usage metering and billing system",
  blurb:
    "Turn a firehose of usage events into money that's provably correct — never double-billed, never lost — while cutting customers off at their spend cap in near-real-time.",
  prompt:
    "Design the usage-metering and billing system behind a large paid API — think a per-token LLM API or a per-request cloud service. Every call the API serves emits a usage event: which customer, what they used, how much, when. From those events you need to meter usage accurately, stop customers when they hit a quota or a spend cap, roll everything up into monthly invoices, and stand behind those invoices when a customer disputes the charge. Walk me through the path an event takes from the moment an API call finishes to the moment it appears on a bill, and tell me how you keep that pipeline correct.",
  requirements: [
    "Ingest a high-volume stream of usage events (customer, metric, quantity, timestamp) from the API fleet",
    "Enforce quotas and hard spend caps in near-real-time — cut a customer off once they exceed their limit",
    "Aggregate events into per-customer, per-period rollups and generate invoices from them",
    "Handle late, out-of-order, and duplicate events without corrupting totals",
    "Support corrections, credits, and reconciliation, and be able to prove any line item on a disputed invoice",
    "The hard part: events are money, delivered at-least-once over an unreliable network, so the pipeline must be idempotent (a retried event must not double-bill) and lossless (a dropped event is lost revenue or a wrong bill) — exactly-once *effect* over an at-least-once transport",
  ],
  scale:
    "Hundreds of thousands of usage events per second at peak from a global API fleet; millions of customers; monthly invoices that must reconcile to the cent; spend caps that should take effect within seconds of being crossed; events can arrive seconds to hours late; billing data retained for years for audit and dispute resolution",
  referenceArchitecture:
    "The API fleet emits a usage event per call. The first correctness decision is at the source: each event carries a stable, deterministic idempotency key (e.g. request ID, or a hash of tenant+meter+time-bucket) so the same logical usage is recognizable no matter how many times it's delivered. Events go onto a durable, replayable log (e.g. Kafka/Kinesis) partitioned by customer, which decouples producers from consumers and lets you reprocess history if a downstream bug corrupts a rollup. There are deliberately two consumers of that log, because the problem has two conflicting needs. (1) A fast enforcement path maintains near-real-time counters per customer (e.g. in a fast in-memory store) so quota/spend-cap checks are cheap; when a customer crosses a cap the API fleet starts rejecting their calls. This path optimizes for freshness and tolerates small inaccuracy — it may slightly over- or under-count at the edges, and you accept that the enforcement counter is an approximation that gets trued-up later. (2) A slow accounting path is the system of record: it dedupes by idempotency key (e.g. an exactly-once sink, or an idempotent upsert keyed on the event ID into a durable store), then aggregates into immutable, append-only rollups per customer per billing period. The tension between them is the whole problem: enforcement needs fresh counters (batchy aggregation is too slow to stop a runaway spender), while billing needs correct totals (fast counters drift and can't be trusted for money) — so you run both and reconcile the fast path against the authoritative rollups. Late and out-of-order events are handled with event-time windowing and a watermark/grace period; events arriving after a period closes don't mutate a sealed invoice — they land as an adjustment/correction in the next period, which keeps invoices immutable and auditable. Aggregation is designed so it can be recomputed deterministically from the raw log (the log is the source of truth; rollups are a materialized view), which is what lets you answer a dispute: replay the customer's raw events for the period and show they sum to the invoiced amount. Corrections and credits are modeled as first-class signed adjustment events, never in-place edits, so the ledger stays append-only and every number on a bill traces to underlying events. Capacity: hundreds of thousands of events/sec means partitioning by customer for horizontal scale, and the dedupe store must sustain that write rate — a common move is to dedupe within a bounded time window (retries arrive close together) rather than remembering every event ID forever. Equally valid variations: a Lambda/Kappa-style split (streaming layer for the fast approximate view, batch layer for the authoritative recompute) instead of two stream consumers; storing raw events in a columnar warehouse and aggregating with scheduled batch jobs for billing while a separate streaming counter handles enforcement; or a double-entry ledger for the money side. What must be present regardless of stack: a stable idempotency key that survives retries, a durable replayable source of truth, dedupe that gives exactly-once *effect*, event-time handling for late data, and immutable rollups plus signed adjustments for auditability. What's wrong is a single 'increment a counter in Redis on each request' path with no dedupe, no durable log, and no way to recompute — it double-bills on retry, loses events on a crash, and can't defend a disputed invoice.",
  rubric: [
    {
      key: "correctness-idempotency",
      title: "Metering correctness: idempotency & no loss",
      weight: 40,
      criteria:
        "Treats usage events as money: the pipeline achieves exactly-once *effect* over an at-least-once transport, so a retried or redelivered event does not double-bill, and a crash or backpressure does not silently drop an event (which is lost revenue or a wrong charge). A strong answer pins this to a concrete mechanism-agnostic property — a stable idempotency key that survives retries plus dedupe on that key, and a durable, replayable source of truth so nothing is lost and totals can be recomputed. It reasons about where duplicates actually come from (producer retries, consumer reprocessing, at-least-once queues) and how the dedupe store scales at the stated event rate (e.g. bounded-window dedupe). An adequate answer says 'make it idempotent' or 'use a queue' without naming what the key is, how dedupe holds under load, or how a dropped event is detected; that's the difference between a senior and a mid here.",
    },
    {
      key: "enforcement-vs-accuracy",
      title: "Near-real-time enforcement vs. accurate aggregation",
      weight: 25,
      criteria:
        "Recognizes the central tension: cutting a customer off at a spend cap needs *fresh* counters within seconds, while a correct invoice needs *accurate* totals that are naturally batchy and delayed — and these pull in opposite directions. A strong answer resolves it by separating the two paths: a fast, deliberately approximate enforcement counter for quotas/caps, and a slower authoritative accounting path for billing, with the fast path reconciled/trued-up against the authoritative one. It reasons quantitatively about the enforcement lag (how far can a customer overshoot their cap before the counter catches up, and is that acceptable) and about distributed enforcement across many gateway instances. An answer that uses one exact-and-fresh counter for both — or only builds accurate batch aggregation with no near-real-time cutoff — misses the tension.",
    },
    {
      key: "rollups-late-data",
      title: "Aggregation, late/out-of-order events & invoicing",
      weight: 20,
      criteria:
        "Aggregates raw events into per-customer, per-period rollups suitable for invoicing, and handles the messy reality that events arrive late and out of order. A strong answer uses event time (not arrival time) with an explicit watermark/grace policy, and decides deliberately what happens to an event that arrives after its billing period closes — landing it as a correction/adjustment in a later period rather than mutating a sealed invoice, so invoices stay immutable. It reasons about the boundary case (the event that straddles month-end) and about aggregation cost at scale. An adequate answer buckets by wall-clock arrival time and has no story for the late event or the closed period.",
    },
    {
      key: "reconciliation-audit",
      title: "Reconciliation, corrections & auditability",
      weight: 15,
      criteria:
        "Can defend a bill. A strong answer keeps the raw event log as the system of record with rollups as a recomputable materialized view, so a disputed line item can be proven by replaying that customer's events and showing they sum to the invoice. Corrections, credits, and refunds are modeled as first-class signed adjustments (append-only), never in-place edits, preserving an audit trail. It also describes reconciling the fast enforcement counter against the authoritative totals and detecting drift/gaps. An adequate answer stores only aggregated counters, edits totals in place when something's wrong, and has no way to reconstruct how a number was reached — which is disqualifying for a system that bills real customers.",
    },
  ],
  seniorAdditions: [
    "Bounded-window deduplication (retries cluster in time, so you dedupe within a window instead of remembering every event ID forever) with an explicit argument for why the window is safe given retry behavior",
    "Treating the enforcement counter as an SLA on overshoot — quantifying how much a customer can exceed a hard spend cap before the fast path reacts, and offering a tighter path (per-request debit against a pre-reserved budget) for customers where zero overshoot matters",
    "A double-entry or append-only ledger for the money side, with corrections/credits as signed reversing entries so the books always balance and every charge is traceable",
    "Designing rollups to be deterministically recomputable from the immutable log, so a downstream aggregation bug is fixed by replay rather than by manual data surgery, and closed invoices are never mutated",
    "Metering the meter: monitoring for event-loss (sequence gaps, producer-vs-consumer count reconciliation), duplicate rates, and enforcement-vs-billing drift, with alerts before customers notice on their bill",
  ],
  followUps: [
    "A producer retries an event three times because it never saw the ack, and separately a consumer reprocesses a partition after a crash. Walk me through exactly why neither one double-bills the customer.",
    "A customer sets a $500 hard spend cap and then hammers the API. How far past $500 can they get before you cut them off, and where does that overshoot come from?",
    "An event with yesterday's timestamp arrives after you've already closed and sent yesterday's invoice. What happens to it?",
    "A customer disputes their invoice, claiming they were charged for calls they never made. How do you prove — or disprove — the charge?",
    "Your fast enforcement counter says a customer used 1.0M units this month but the authoritative billing rollup says 1.02M. Which one do you bill, why are they different, and what do you do about the gap?",
  ],
};
