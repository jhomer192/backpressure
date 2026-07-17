import type { Problem } from "./types";

export const paymentSystem: Problem = {
  id: "payment-system",
  title: "Design a payment system",
  blurb:
    "Move money through an unreliable external gateway without ever double-charging, losing a cent, or letting the books drift out of balance.",
  prompt:
    "Design the payments backend for a marketplace. A buyer checks out and you charge their card through an external payment gateway (think Stripe/Adyen), then later you settle funds out to sellers. The hard part isn't the happy path — it's that clients retry, networks time out, and the external gateway can succeed on its side while your request appears to fail. Money must never be wrong: no double charges, no lost payments, and at any moment you must be able to say exactly how much every party is owed. Assume you'd rather reject or delay a payment than record it incorrectly.",
  requirements: [
    "Charge a buyer's card through an external gateway and record the result",
    "A retried or duplicated charge request must never charge the buyer twice",
    "Maintain an authoritative record of every party's balance at all times",
    "Reconcile your records against the external gateway's, catching any drift",
    "Prefer correctness/consistency over availability when they conflict",
  ],
  scale:
    "Millions of transactions/day (tens to low-hundreds per second, spiky), amounts must be exact to the cent, and records are retained for years for audit",
  referenceArchitecture:
    "The core is an append-only, double-entry ledger as the single source of truth: every money movement is one immutable transaction made of balanced debit/credit entries (sum to zero), and balances are derived by folding the entries, never mutated in place — so history is auditable and 'wrong' states can't be quietly overwritten. Charges are made idempotent end-to-end with a client-supplied idempotency key: the first request records an intent (status=pending) keyed by that id inside a transaction; a duplicate request finds the existing record and returns its result instead of charging again, and the same key is passed through to the gateway so even the external side dedups. The genuinely hard region is the gap between 'I called the gateway' and 'I know the outcome' — a timeout leaves the charge in an unknown state, so the design never assumes failure: the intent stays pending, is retried against the gateway (safe because of the idempotency key), and a reconciliation process compares local records against the gateway's authoritative list (via webhooks and/or periodic pulls) to resolve every pending into settled/failed and to catch any drift in either direction. Exactly-once here means exactly-once *effect* despite at-least-once delivery: local commit and external side effect are made consistent by idempotency + reconciliation, not by a distributed transaction across your DB and the gateway (which you don't get). This system deliberately chooses consistency/durability over availability — it uses a strongly-consistent, durable store and would rather refuse a charge than record it twice or lose it. Payouts to sellers are separate ledger transactions, often gated on funds settling. Capacity is modest (hundreds/sec) so throughput isn't the challenge — correctness, ordering, and auditability are. Equally valid alternatives: a relational DB with serializable transactions vs an event-sourced ledger replayed from an immutable log; webhook-driven vs polling reconciliation; and a saga/orchestrator for multi-step settlement vs a state-machine per payment.",
  rubric: [
    {
      key: "idempotency",
      title: "Idempotent charges",
      weight: 25,
      criteria:
        "A retried, duplicated, or concurrently-submitted charge request results in at most one actual charge, enforced by a durable idempotency mechanism that spans the whole flow — including the call to the external gateway, not just the client edge. A great answer handles two identical requests racing in parallel (not just sequential retries) and defines what the second caller sees.",
    },
    {
      key: "ledger",
      title: "Ledger as source of truth",
      weight: 30,
      criteria:
        "There is one authoritative, auditable record of money movement that is append-only and balanced (money is conserved — nothing created or destroyed), with balances derived rather than mutated in place, so any past state can be reconstructed and no entry is silently edited. A great answer can explain how a correction/refund is represented (a new compensating entry, not a deletion) and why immutability is what makes audit possible.",
    },
    {
      key: "exactly-once-gateway",
      title: "Exactly-once across the external gateway",
      weight: 25,
      criteria:
        "The design explicitly handles the unknown-outcome window when the gateway call times out — it does not assume success or failure, keeps the charge in a resolvable pending state, and drives it to a definite outcome safely (safe retry via the idempotency key, plus reconciliation against the gateway's own record). A great answer recognizes there is no distributed transaction spanning their DB and the gateway, and achieves exactly-once *effect* rather than pretending atomicity.",
    },
    {
      key: "consistency-reconciliation",
      title: "Consistency choice & reconciliation",
      weight: 20,
      criteria:
        "The candidate consciously trades availability for correctness (strong consistency/durability, refuse rather than mis-record) and has an ongoing reconciliation that compares local truth against the gateway/bank on a defined cadence to detect and repair drift within a bounded window, rather than trusting that in-band writes never diverge. A great answer treats reconciliation as a routine correctness mechanism run continuously — not just an error path — and names what happens when it finds a discrepancy (which side is authoritative and the compensating entry that repairs it).",
    },
  ],
  seniorAdditions: [
    "Money as integer minor units with explicit currency, never floats, and how rounding is handled in splits/fees",
    "The precise failure taxonomy of the timeout window (success-lost-response vs true failure vs slow) and how each is resolved without a human",
    "Webhook handling that is itself idempotent and ordered-tolerant, since gateways deliver out of order and more than once",
    "Separating authorization from capture, and modeling partial captures/refunds/chargebacks as first-class ledger events",
    "Audit, compliance, and least-privilege around the money path (immutable log, who can write entries, reconciliation as a control)",
  ],
  followUps: [
    "Your charge call to the gateway times out. You have no idea if the card was charged. Walk me through exactly what your system does next.",
    "Two identical checkout requests with the same idempotency key hit two different servers at the same millisecond. What guarantees only one charge?",
    "A seller emails claiming their balance is wrong by twelve cents. How does your design let you prove what actually happened?",
    "The gateway's nightly reconciliation file shows a payment they have that you don't. What went wrong, and how does your system self-heal?",
    "Why not just use a distributed transaction across your database and the payment gateway — what stops that from working here?",
  ],
};
