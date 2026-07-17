import type { Problem } from "./types";

export const shippingTracking: Problem = {
  id: "shipping-tracking",
  title: "Design a package tracking system",
  blurb:
    "Ingest a messy firehose of carrier scan events, fold them into one ordered package timeline, predict an ETA, and fan status out to everyone watching.",
  prompt:
    "Design a package tracking system, like the one behind a retailer's 'where's my order?' page. Packages move through a lifecycle — label created, picked up, in transit, out for delivery, delivered/exception — and status comes from many external carriers (UPS, FedEx, USPS, regional couriers) whose feeds are inconsistent: some push webhooks, some you must poll, events arrive late, out of order, duplicated, and in different formats. You need to normalize all of that into one coherent, correctly-ordered timeline per package, predict and update a delivery ETA, and fan out status changes to everyone subscribed to that package — the buyer's app, email/SMS notifications, and internal dashboards. Reads are heavy (people refresh their tracking page a lot) and the truth is owned by external systems you don't control.",
  requirements: [
    "Ingest tracking events from many carriers via both push (webhook) and pull (polling)",
    "Normalize heterogeneous events into one ordered, deduplicated timeline per package",
    "Predict and continuously update a delivery ETA as events arrive",
    "Fan out status changes to many subscribers (app, notifications, dashboards)",
    "Serve heavy read traffic on 'where is my package?' with low latency",
  ],
  scale:
    "Hundreds of millions of active packages, billions of tracking events, event ingestion spiky and carrier-dependent, tracking-page reads far outnumber writes, events routinely arrive late/out-of-order/duplicated, ETA freshness expected within minutes of a new scan",
  referenceArchitecture:
    "Ingestion is a normalization layer that accepts both webhooks (carrier pushes) and polling (a scheduler pulls carriers that don't push), mapping each carrier's format into a canonical event { package, carrier, status_code, location, carrier_timestamp, received_at }. Raw events land on a durable event stream/queue first (so a burst or a slow downstream can't drop data — the queue absorbs the firehose), then a processor folds them into per-package state. The core difficulty is that events are late, out-of-order, and duplicated: the timeline must be event-time-ordered (by the carrier's scan timestamp, not arrival time) and idempotent — dedupe on a stable event identity (carrier + package + status + timestamp) so a redelivered webhook or an overlap between poll and push doesn't create a duplicate step, and a late event slots into its correct historical position rather than corrupting 'latest status'. Per-package current status is a derived projection (latest meaningful event under the lifecycle state machine, guarding against illegal/regressive transitions — e.g. don't let a stale 'in transit' overwrite a real 'delivered'). The append-only event log is the source of truth; current status and timeline are read models built from it. ETA is a prediction updated as events arrive — from route/historical transit times, current location, and carrier — recomputed on relevant events and stored on the read model. Fan-out is decoupled: a status change emits an event that (a) updates the read model serving the tracking page and (b) triggers notifications (push/email/SMS) through a durable, retryable, idempotent delivery path so a buyer isn't notified twice for the same step. Reads dominate massively and are latency-sensitive: the 'where is my package?' page is served from a denormalized, cached read model (current status + timeline + ETA) that can be slightly stale, since authoritative truth is the external carrier and eventual consistency is fine for a tracking page. Subscribers can get push updates via persistent connections or be notified out of band. Capacity: write path must absorb bursty, duplicate-heavy carrier ingestion without loss; read path must scale to far-larger query volume via caching/denormalization; the two are separated (CQRS-style). Equally valid alternatives: webhook-first with polling fallback vs. uniform polling; event-sourced timeline vs. mutable current-status row plus event log; stream processor vs. batch fold; ML vs. heuristic ETA.",
  rubric: [
    {
      key: "ingestion-durability",
      title: "Multi-carrier ingestion & durability",
      weight: 20,
      criteria:
        "The design ingests from heterogeneous carriers via both push and pull, normalizes them into a canonical event shape, and buffers the bursty firehose durably (queue/stream) so a spike or a slow consumer never drops events. A great answer treats the external carriers as the owners of truth and handles the operational reality that some feeds push and some must be polled.",
    },
    {
      key: "ordering-dedup",
      title: "Ordering, dedup & timeline correctness",
      weight: 30,
      criteria:
        "The per-package timeline is correct despite late, out-of-order, and duplicated events: ordering is by event/scan time not arrival time, ingestion is idempotent via a stable event identity, and current status is derived under a lifecycle state machine that rejects illegal/regressive transitions (a stale event can't overwrite a real 'delivered'). A great answer stores an append-only event log as truth with status/timeline as derived read models, so a late event slots into history without corrupting the head.",
    },
    {
      key: "read-fanout",
      title: "Read scaling & subscriber fan-out",
      weight: 30,
      criteria:
        "Heavy 'where is my package?' read traffic is served from a denormalized, cached read model that tolerates slight staleness, and status changes fan out to many subscribers (app, notifications, dashboards) through a path decoupled from ingestion. Notification delivery is durable, retryable, and idempotent so a buyer isn't double-notified for one step. A great answer separates the high-volume read side from the write side and justifies why eventual consistency is acceptable for a tracking page.",
    },
    {
      key: "eta-prediction",
      title: "ETA prediction & updates",
      weight: 20,
      criteria:
        "A delivery ETA is predicted from available signals (route/historical transit, current location, carrier) and continuously updated as new events arrive, stored on the read model for fast serving. The candidate treats ETA as an evolving prediction with uncertainty, not a fixed promise, and recomputes it on relevant events. A great answer reasons about what makes an ETA confident vs. shaky and how an exception/delay event revises it.",
    },
  ],
  seniorAdditions: [
    "Idempotent, event-time-ordered ingestion with a stable event identity so poll/push overlap and webhook redelivery converge to one timeline",
    "A lifecycle state machine that guards against regressive/illegal transitions and reconciles conflicting carrier reports for the same package",
    "CQRS split — an append-only event log as source of truth with independently-scaled, denormalized read models for the tracking page and dashboards",
    "Notification de-duplication and user preferences so a flurry of scans doesn't spam a buyer, with delivery retries that stay idempotent",
    "ETA as a model with confidence/uncertainty, backtested against actuals, that degrades gracefully when a carrier's data is sparse",
  ],
  followUps: [
    "A carrier redelivers the same 'out for delivery' webhook three times, and a poll also picks it up. How does your timeline stay correct?",
    "A 'delivered' event arrives, then a delayed 'in transit' scan from an hour earlier shows up. What does the package's current status become, and why?",
    "Your tracking page takes 50x more reads than you get carrier events. How do you serve it, and what staleness is acceptable?",
    "A carrier feed goes down for two hours then dumps a backlog. What happens to ingestion, ordering, and ETAs?",
    "How do you fan a single status change out to the app, an email, and an SMS without notifying the buyer twice for the same step?",
  ],
};
