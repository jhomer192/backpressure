import type { Problem } from "./types";

export const flashSale: Problem = {
  id: "flash-sale",
  title: "Design a flash sale / limited drop",
  blurb:
    "A million buyers, a thousand units, one second — sell exactly the stock and never oversell.",
  prompt:
    "We're launching a limited sneaker drop: 1,000 pairs go on sale at exactly noon. We expect around a million people hitting 'buy' in the first second, then a long tail. Design the system that sells exactly 1,000 pairs — no oversell, and no leaving stock unsold if there's demand — takes payment, and stays up under that spike.",
  requirements: [
    "Sell exactly the available inventory — never oversell",
    "Survive a massive, instantaneous traffic spike without falling over",
    "Give users a coherent, fair experience instead of random errors",
    "Take payment and confirm the order reliably",
    "Handle ~1M concurrent buy attempts against 1,000 units in the first second",
  ],
  scale:
    "1,000 units; ~1,000,000 buy requests in the first second, then a decaying tail; near-zero traffic before the drop, so the spike is effectively cold-to-peak instantly.",
  referenceArchitecture:
    "A CDN/edge serves the static drop page and absorbs read traffic. An admission-control / waiting-room tier fronts the purchase API: it admits only a bounded rate of users (e.g. signed queue tokens dripped from a virtual queue) so the backend ever sees only a few thousand real attempts, while the other ~995k get a coherent 'you're in line / sold out' response instead of a 500. Inventory is a single small hot counter in an in-memory store supporting an atomic decrement-with-floor (e.g. Redis DECR or a Lua reserve script) — that atomic op is the oversell guard, because a durable DB row lock per attempt would serialize into a meltdown, so the durable order record is written asynchronously after a successful reserve. A reservation model holds a unit for a short TTL during checkout; unpaid holds expire and return stock. Payment runs behind the reservation, idempotently. Bots are shed at the edge with rate limits, proof-of-work/CAPTCHA, and per-identity purchase caps. Capacity: the 1M req/s must be collapsed at the edge to single-digit-thousands of reserve ops/s that one in-memory counter can serve — the hard parts are admission and atomic oversell-prevention, not storage. Equally valid: pre-generate exactly 1,000 claim tokens and hand them out (tokens gone = sold out), or shard the inventory into N buckets to spread the hot key.",
  rubric: [
    {
      key: "admission",
      title: "Admission control & load shedding",
      weight: 30,
      criteria:
        "The million-request spike is collapsed before it reaches stateful services: a bounded number of attempts are admitted by some mechanism (queue, token drip, edge shedding) and everyone else gets a coherent 'in line / sold out' response rather than errors or a toppled backend. A great answer quantifies the collapse — from ~1M req/s at the edge down to the single-digit-thousands/s the inventory reserve can actually serve — and is explicit that admission, not storage, is what makes the numbers survivable.",
    },
    {
      key: "oversell",
      title: "Oversell prevention",
      weight: 30,
      criteria:
        "Inventory can never go below zero under massive concurrency: the decrement-and-check is atomic by some mechanism, the candidate can explain why naive read-then-write or per-attempt row locking fails here, and reserved-but-unpaid units are reconciled so stock is neither oversold nor silently leaked.",
    },
    {
      key: "hot-key",
      title: "Hot-key contention",
      weight: 20,
      criteria:
        "The single inventory count is recognized as a contention hotspot and served from a fast atomic path rather than a durable-DB write per attempt, with awareness that even one atomic key has a throughput ceiling and a concrete plan to shard/partition inventory if that ceiling is near.",
    },
    {
      key: "fairness-payment",
      title: "Fairness, payment & abuse",
      weight: 20,
      criteria:
        "The purchase completes correctly end-to-end: payment is decoupled from the reserve and idempotent, bots/scripts are mitigated so real users get a fair shot, and the candidate reasons about the checkout-abandon and payment-failure paths returning inventory.",
    },
  ],
  seniorAdditions: [
    "Pre-warming / scaling out capacity before the drop, since reactive autoscaling reacts after the spike is already over",
    "Graceful degradation: once the counter hits zero, serve a static sold-out page from the edge instead of hitting the backend",
    "A virtual queue that shows position/ETA to kill the refresh-storm feedback loop",
    "An idempotent buy endpoint so client retries during the spike don't double-reserve",
    "Inventory sharding with end-of-sale rebalancing so leftover per-bucket stock isn't stranded",
  ],
  followUps: [
    "Two users reserve the last pair at the same microsecond — walk me through why exactly one wins.",
    "A user reserves a pair then their payment fails — when and how does that unit come back?",
    "How do you keep autoscaling from being useless when the whole spike lasts one second?",
    "How do you stop one scripter from grabbing 200 pairs?",
    "The inventory node dies at 12:00:01 with 400 units sold — how do you avoid overselling or losing the other 600?",
  ],
};
