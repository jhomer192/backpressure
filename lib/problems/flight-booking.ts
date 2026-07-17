import type { Problem } from "./types";

export const flightBooking: Problem = {
  id: "flight-booking",
  title: "Design a flight booking system",
  blurb:
    "Search across dozens of airlines, hold a seat while someone enters their card, and never, ever sell the same seat twice.",
  prompt:
    "Design a flight booking system like Expedia, Kayak, or an airline's own site. Users search for flights across many airlines, see fares and availability, pick seats, and book. Behind the scenes, inventory and pricing live in airline systems (GDS-style), a seat has to be held while the traveler pays, fare rules are complex, and the one thing you can never do is sell the same seat to two people. Walk me through search across all that inventory, how a booking actually commits, and how you guarantee no double-booking while a payment is in flight.",
  requirements: [
    "Search flights across many airlines/providers with fares and availability",
    "Hold a selected seat/fare for a bounded time while the traveler completes payment",
    "Apply fare rules and pricing correctly at booking time",
    "Guarantee no double-booking — a seat is sold at most once — even under concurrent attempts",
    "The constraint that makes it hard: authoritative inventory lives in external, slow, rate-limited airline/GDS systems you don't control, yet you must present fast search AND commit bookings with strict correctness against that external source of truth",
  ],
  scale:
    "Millions of searches/day, read-heavy and spiky (a route can be searched thousands of times before one booking); bookings comparatively rare but each is high-value and must be exactly-correct; dozens of external airline/GDS providers with high latency, rate limits, and occasional unavailability; hold windows on the order of minutes",
  referenceArchitecture:
    "The heart of this problem is a split between a read-heavy search path that can tolerate staleness and a write path that cannot tolerate error, layered over external systems that are the real source of truth. Search: you cannot hit slow, rate-limited GDS/airline APIs on every user query, so search is served from a cache/aggregated inventory layer that's continuously refreshed — but the candidate must own that this cache is inherently stale, so the displayed fare/availability is a hint, and the price/availability is re-validated against the authoritative system at booking time (the classic 'price changed / seat gone' moment). Aggregating dozens of providers means fan-out with per-provider timeouts, partial results, and normalization of heterogeneous fare data. Booking is the correctness-critical path. The double-booking guarantee comes from a bounded hold/reservation against the authoritative inventory: you place a temporary hold (in the airline/GDS system where the seat truly lives, or in your own inventory if you own it) that reserves the seat for a few minutes, take payment, then confirm — and release the hold on timeout or failure. Concurrency correctness comes from the authoritative store enforcing at-most-once allocation (conditional/atomic decrement, unique constraint, optimistic concurrency, or a lock) — not from your app-tier hoping two requests don't collide. Because payment and external confirmation are multi-step and can fail partway, booking is a distributed workflow with compensation: hold → charge → confirm, with a saga/state machine that can release the hold and refund if any step fails, and idempotency keys so a retried booking doesn't double-charge or double-book. Fare rules/pricing are evaluated at commit against authoritative data. Capacity: search dominates volume and is the caching/fan-out problem; bookings are low-volume but each is a small distributed transaction where correctness beats latency. Equally valid variations: own-inventory vs. pure GDS pass-through; hold enforced at GDS vs. in a local inventory ledger; saga/2-phase-ish workflow vs. a coordinator with compensations; optimistic vs. pessimistic concurrency on the seat.",
  rubric: [
    {
      key: "no-double-book",
      title: "No double-booking under concurrency",
      weight: 35,
      criteria:
        "A seat is sold at most once even when two travelers race for it, and the guarantee comes from the authoritative inventory enforcing at-most-once allocation — atomic/conditional allocation, unique constraint, optimistic concurrency, or a lock — not from the app tier wishing away the collision. The candidate can walk through two concurrent bookings for the last seat and show exactly where one is rejected. A great answer names the failure the naive read-check-write approach hits.",
    },
    {
      key: "hold-payment-workflow",
      title: "Seat holds & the booking workflow",
      weight: 25,
      criteria:
        "A selected seat is reserved for a bounded window while payment completes, and the multi-step commit (hold → pay → confirm) is treated as a distributed workflow that can fail partway — with compensation to release holds and refund, and idempotency so retries don't double-charge or double-book. The candidate reasons about what happens when payment succeeds but confirmation fails, or the hold expires mid-payment.",
    },
    {
      key: "search-vs-truth",
      title: "Search over stale cache vs. authoritative truth",
      weight: 25,
      criteria:
        "Search is served from a refreshed cache/aggregate rather than hitting slow external systems per query, AND the candidate explicitly owns that this data is stale — a hint, not a promise — so price/availability is re-validated against the source of truth at booking time. Strong answers handle the read-heavy spiky volume and the 'price changed / seat gone at checkout' reality rather than assuming search results are bookable.",
    },
    {
      key: "external-integration",
      title: "External provider integration & resilience",
      weight: 15,
      criteria:
        "The design treats airline/GDS systems as slow, rate-limited, heterogeneous, and sometimes-down: fan-out search with per-provider timeouts and partial results, normalization of differing fare/inventory formats, and graceful degradation when a provider is unavailable. The candidate reasons about not letting one slow provider stall the whole search and respecting rate limits rather than hammering them.",
    },
  ],
  seniorAdditions: [
    "Idempotency keys end-to-end so a user double-clicking 'book' or a client retry never creates two bookings or two charges",
    "A saga/compensation state machine for the hold→charge→confirm flow that can reliably unwind a partial failure, plus a reconciler that sweeps orphaned holds and stuck bookings",
    "Handling the price-changed-at-checkout case as a product decision, not just an error — re-quote, absorb small deltas, or fail cleanly",
    "Per-provider circuit breakers and adaptive rate limiting so a degraded GDS is shed from search rather than dragging every query down",
    "Cache freshness strategy tuned per route volatility — hot volatile routes refreshed aggressively, stable ones cheaply — to bound how stale a shown fare can be",
  ],
  followUps: [
    "Two people click 'book the last seat' at the same millisecond. Trace both requests — where exactly does one of them lose?",
    "Payment succeeds but the airline confirmation call times out. What state is the booking in, and how do you resolve it?",
    "The fare shown in search is $300 but at checkout the airline says $340. What does the user experience, and what did your design assume?",
    "A user's seat hold expires while their card is being charged. Now what?",
    "One of your twelve airline providers goes down and starts timing out. What happens to a search that includes their routes?",
  ],
};
