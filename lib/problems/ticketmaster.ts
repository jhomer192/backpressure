import type { Problem } from "./types";

export const ticketmaster: Problem = {
  id: "ticketmaster",
  title: "Design a ticket booking system",
  blurb:
    "Sell a fixed pool of seats to a stampede of buyers with zero double-booking and a fair way to decide who even gets to try.",
  prompt:
    "Design a ticketing system for live events. Most of the time traffic is calm, but when a hot show goes on sale, a hundred thousand people hit 'buy' in the same few seconds for a venue with far fewer seats than that. A user picks seats, holds them while they enter payment, and the hold expires if they dawdle so the seats return to the pool. The absolute rule: a physical seat is sold to exactly one person — no double-booking, ever, no matter how many people are racing for it. And it should feel fair: someone shouldn't lose a seat to a bot or to sheer luck of server routing while they were first in line.",
  requirements: [
    "Let a user browse and select specific seats for an event",
    "Hold selected seats during checkout, releasing them if the hold expires",
    "Guarantee a seat is confirmed to at most one buyer, even under a stampede",
    "Admit the crowd fairly rather than first-random-wins or bot-wins",
    "Keep the site responsive for the vast majority who won't get a seat",
  ],
  scale:
    "~100k concurrent users hitting one on-sale in the first seconds; a single event has thousands to ~100k seats; that one event is a single blistering hot partition while the rest of the catalog is quiet",
  referenceArchitecture:
    "Two problems stacked: admission (who gets to try) and inventory correctness (making sure a seat sells once). For correctness, each seat is a row/record with a state (available→held→sold) and the transition is guarded by an atomic conditional operation — a conditional update / row lock / compare-and-set that only succeeds if the seat is currently available — so two concurrent claims for the same seat, exactly one wins and the other is cleanly told 'taken'. A hold sets state=held with an expiry (a TTL or expires_at) and creates a temporary right to buy; if payment doesn't complete, a reaper (or lazy check on next read) flips it back to available — the tricky part is releasing exactly once without a race between the reaper and a late-arriving payment, resolved by making confirm itself a guarded transition off the still-valid hold. Because the whole crowd targets one event, that event is a hot partition; naive designs melt because every request contends on the same rows. The standard shield is a virtual waiting room / admission control in front: arriving users get a queue token and are admitted into the purchase flow at a rate the seat-inventory backend can actually sustain, which both bounds contention and creates fairness (FIFO-ish by arrival, not by luck of load-balancer routing or bot speed). Behind the waiting room, the seat map can be served from cache (eventually-consistent 'looks available'), while the authoritative claim is always the atomic transition — so the cache being slightly stale is fine, it just means an occasional 'someone just took that.' Capacity: 100k arrivals in seconds is a huge front-door burst but only thousands of actual seats, so the waiting room converts a spike into a metered trickle and the inventory store only ever sees ~sustainable write rate. Equally valid alternatives: DB row locks / SELECT FOR UPDATE vs a distributed lock or a per-seat CAS in a fast KV store; a dedicated queue-based waiting room vs token-bucket admission at the edge; and reaper-based vs lazy hold expiry.",
  rubric: [
    {
      key: "no-double-booking",
      title: "No double-booking under contention",
      weight: 30,
      criteria:
        "A seat is confirmed to at most one buyer even when many buyers race for it simultaneously, guaranteed by an atomic guarded state transition (by any mechanism — conditional update, row lock, CAS) rather than a read-then-write that can interleave. A great answer walks the exact interleaving of two concurrent claims and shows precisely where the loser is rejected.",
    },
    {
      key: "holds-expiry",
      title: "Seat holds & expiry",
      weight: 20,
      criteria:
        "Holds temporarily remove seats from the pool and reliably return them if checkout doesn't complete, without leaking seats (held forever) or releasing a seat out from under an in-flight payment. A great answer closes the race between hold-expiry and a late payment — confirmation is itself a guarded transition off a still-valid hold — so expiry and purchase can't both win.",
    },
    {
      key: "admission-fairness",
      title: "Admission control & fairness",
      weight: 30,
      criteria:
        "The 100k-person stampede is shielded from the inventory core: arrivals are admitted into the buy flow at a sustainable rate so the hot data isn't hammered by the full crowd at once, and ordering is fair (roughly by arrival) rather than won by luck of routing or by bots. A great answer explains how the waiting room both bounds backend contention and delivers fairness, keeps admission (approximate, best-effort, allowed to be slightly lossy) a separate guarantee from the exact one-seat-one-buyer claim behind it — so a hiccup in the waiting room can never cause a double-sale — and describes what the 99k who won't get seats actually experience.",
    },
    {
      key: "hot-partition",
      title: "Hot-partition & scale reasoning",
      weight: 20,
      criteria:
        "The candidate recognizes that one on-sale is a single extreme hot spot (all contention on one event's seats) rather than uniform load, and their design keeps that from melting — metering the write rate to inventory, serving the seat map from a read replica/cache while keeping the authoritative claim atomic, and sizing to 'thousands of real seats' not '100k requests.' A great answer distinguishes the harmless stale-read path from the must-be-correct claim path.",
    },
  ],
  seniorAdditions: [
    "Bot/abuse defense integrated with fairness (proof-of-work, rate limits, account/payment-method throttles) since 'fair' is meaningless if scripts jump the line",
    "Idempotent purchase so a user frantically double-clicking 'buy' doesn't buy two tickets or lose their hold",
    "Overselling on purpose for 'best available' / general-admission via an atomic counter, and where seat-level vs count-level inventory each fit",
    "Graceful waiting-room UX: honest position/ETA, and handling users who abandon or refresh without losing their place or leaking a slot",
    "Post-sale realities: resale/transfer, partial refunds returning seats to the pool, and dynamic re-release of expired holds mid-sale",
  ],
  followUps: [
    "Two people click the exact same seat at the exact same instant on two different servers. Trace what happens to each request.",
    "A user holds four seats, then closes their laptop. Walk me through how and when those seats become buyable again — and why a payment arriving one second late doesn't double-sell.",
    "100k people arrive in three seconds for 5k seats. What does the inventory database actually see per second, and why doesn't it fall over?",
    "The seat map a user sees says a seat is open, but their claim fails. Is that a bug? Explain why your design allows it and why it's fine.",
    "How do you keep a script that fires 1000 requests/sec from beating a real human who was genuinely first in line?",
  ],
};
