import type { Problem } from "./types";

export const hotelBooking: Problem = {
  id: "hotel-booking",
  title: "Design a hotel / Airbnb booking system",
  blurb:
    "Reason about availability across date ranges, and let two guests race for the same room without ever overbooking a single night.",
  prompt:
    "Design the booking system for a hotel/short-stay marketplace. A guest searches 'places in Lisbon available April 10–14 for 2 people', sees results, picks one, and books it. A listing is available for some nights and not others, and a reservation spans a contiguous range of nights. The core rule: a room can't be booked by two different guests for any overlapping night — no overbooking. Two people can absolutely try to book the last available room for overlapping dates at the same moment, and exactly one should succeed. Build the availability model, the search, and the reservation flow.",
  requirements: [
    "Search listings that are available for a given date range and area/filters",
    "Model each listing's availability across nights, with reservations spanning ranges",
    "Confirm a booking without ever double-booking an overlapping night",
    "Handle two guests racing for the last room over overlapping dates",
    "Support hold-then-confirm tied to payment, with clean release on failure",
  ],
  scale:
    "Millions of listings, tens of millions of nights of inventory, searches over arbitrary date ranges are far more frequent than bookings (heavily read-skewed), bookings themselves are low-rate but must be exactly correct",
  referenceArchitecture:
    "Two distinct concerns: efficiently answering range-availability queries (read-heavy) and committing a reservation without overlap (correctness). Inventory is modeled so that a night is the unit of truth — commonly a per-listing, per-night availability record (or an interval/calendar structure) — because 'available for a range' decomposes into 'available for every night in the range,' and overlap detection is just 'do these two night-sets intersect.' Booking correctness comes from an atomic guarded write: within a transaction, verify every night in the requested range is free and claim them together, so two concurrent bookings for overlapping ranges cannot both commit — one succeeds, the other is rejected. This is naturally enforced by a relational DB with a transaction over the per-night rows (or an exclusion constraint on a date-range type), or by a conditional/compare-and-set claim of the night set; the essential property is all-or-nothing across the whole range, never a partial claim that leaves a half-booked reservation. A hold sets those nights to 'held' with an expiry during checkout and confirms on payment, with release-on-failure guarded the same way so an expiring hold can't race a completing payment. Search is a separate, read-optimized path: because searches vastly outnumber bookings and hit arbitrary date ranges + geo + filters, availability and listing attributes are served from a search index / read replicas / cache that can be slightly stale — the authoritative overlap check happens only at booking time, so a stale 'looks available' just becomes an occasional 'sorry, just booked.' Capacity: millions of listings is a large but shardable dataset (partition by listing or by geo), bookings are low-rate so write contention is only meaningful on a few hot listings, and search latency is the scaling concern, not booking throughput. Equally valid alternatives: per-night rows vs a range/interval type with an overlap exclusion constraint; a dedicated search engine vs materialized availability views; and pessimistic locking of the night rows vs optimistic CAS with retry.",
  rubric: [
    {
      key: "range-modeling",
      title: "Date-range inventory modeling",
      weight: 30,
      criteria:
        "The availability model represents which nights a listing is free and lets a range booking be checked and claimed as a set of nights (or an interval), so 'available April 10–14' and 'does this reservation overlap that one' are answerable and enforceable — not a single availability flag per listing. A great answer reasons about why nights (or intervals) are the right granularity and how overlap detection falls out of it.",
    },
    {
      key: "overbooking",
      title: "Overbooking prevention",
      weight: 25,
      criteria:
        "Two guests booking overlapping ranges for the same room cannot both succeed: the claim across the entire requested range is atomic and all-or-nothing (by any mechanism — a transaction over the night rows, a range-exclusion constraint, or a CAS on the night set), never a partial claim. A great answer traces the concurrent interleaving and shows exactly where the second booking is rejected, and confronts the partial-claim failure mode head-on — a booking that grabs nights 10–12 but finds 13 already taken must roll back the whole range rather than leave a half-booked reservation stranding those nights.",
    },
    {
      key: "search",
      title: "Availability search at scale",
      weight: 25,
      criteria:
        "Range + geo + filter search over millions of listings is served on a read-optimized path (index / replicas / cache) separate from the authoritative booking path, acknowledging searches vastly outnumber bookings and can tolerate slight staleness. A great answer explains why an occasional 'looks available but isn't' at search time is acceptable precisely because the atomic check at booking is the real gate.",
    },
    {
      key: "consistency-lifecycle",
      title: "Consistency & reservation lifecycle",
      weight: 20,
      criteria:
        "The reservation moves through a coherent lifecycle (hold → confirm → cancel) tied to payment, with holds that expire and release cleanly, and the expiry/confirm/cancel transitions are guarded so they can't race into an inconsistent state (e.g. an expiring hold and a completing payment both winning). A great answer picks a consistency stance for the booking write and justifies choosing correctness over availability there.",
    },
  ],
  seniorAdditions: [
    "Handling multi-unit listings (a hotel with N identical rooms) via a per-night count/allotment rather than per-room rows, and where oversell buffers are deliberately used",
    "Hot-listing contention (a famous property on a peak weekend) and keeping that from serializing the whole system",
    "Pricing/availability that varies by night (min-stay, seasonal rates) folded into the same night-granular model",
    "Idempotent booking so a double-submit doesn't create two reservations or two charges, coordinated with the payment step",
    "Cancellation/modification returning the exact freed nights to inventory and keeping search freshness in sync",
  ],
  followUps: [
    "Two guests both try to book the last room for April 10–14 and April 12–16 at the same instant. Walk me through why they can't both get night 13.",
    "Search shows a listing as available, the guest clicks book, and it fails. Why does your design permit that, and why is it the right trade-off?",
    "How do you model a hotel that has 40 identical rooms rather than one unique room — does your overbooking guarantee still hold?",
    "A guest's hold is about to expire at the same moment their payment succeeds. How do you make sure the nights aren't either lost or double-sold?",
    "Searches outnumber bookings a thousand to one. Where does the data for search live, and how stale is it allowed to get before it's a problem?",
  ],
};
