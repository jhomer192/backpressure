import type { Problem } from "./types";

export const giftCardSystem: Problem = {
  id: "gift-card-system",
  title: "Design a gift card system",
  blurb:
    "Money in a ledger: issue and redeem cards, never let a balance go negative, and make redemption idempotent so a retried request can't double-spend.",
  prompt:
    "Design the backend for a gift card system for a large retailer. The system issues gift cards (each with a code and a monetary balance), lets customers check a balance, and lets checkout redeem all or part of a card's balance to pay for an order. A redemption must debit the correct amount atomically — two concurrent checkouts using the same card, or the same request retried after a timeout, must never spend more than the card holds. Tell me how balances are stored, how you keep the money exactly right under concurrency and retries, and how you detect and prevent fraud and double-spend.",
  requirements: [
    "Issue gift cards with a unique, hard-to-guess code and an initial balance",
    "Check a card's current balance quickly",
    "Redeem (debit) all or part of a balance atomically during checkout",
    "A balance can never go negative or be spent twice, even under concurrent redemptions",
    "Redemption is idempotent — the same request retried yields one debit, not two",
    "Detect fraud/abuse: code guessing/enumeration, and abnormal redemption patterns",
    "Full auditable history of every issuance and redemption (money must reconcile)",
  ],
  scale:
    "~500M active cards, ~50M redemptions/day (~600/sec avg, several thousand/sec at holiday peak), each card touched rarely but hot cards exist (promo/corporate cards); balances must reconcile to the cent",
  referenceArchitecture:
    "The core is a money ledger, so correctness beats cleverness. Model each card's balance as the result of an append-only sequence of transactions (issue, redeem, refund, void) rather than a single mutable number — the current balance is derived (or a cached materialized total kept in the same atomic write as the ledger entry). Redemption must be atomic and serialized per card: acquire a per-card guarantee (a row/conditional update that only succeeds if remaining balance >= amount, or an optimistic version/compare-and-set, or a per-card lock) so two concurrent debits can't both read the old balance and both succeed. Idempotency is a first-class requirement: the caller supplies an idempotency key per redemption attempt; the first attempt records (key → result) transactionally with the debit, and any retry with the same key returns the stored result instead of debiting again — this survives client timeouts and at-least-once delivery. Storage is a durable transactional store partitioned by card id/code so all writes for one card land on one partition and can be serialized cheaply; balance reads can be served from the materialized balance (fast) while the ledger remains the source of truth for reconciliation. Codes are issued from a large sparse keyspace with enough entropy to make enumeration infeasible, and are stored hashed so a store leak doesn't hand out spendable balances. Fraud/abuse: rate-limit and lock out balance-check/redeem attempts per code and per client to defeat enumeration, and stream redemption events to an out-of-band analytics/scoring path that flags abnormal velocity (one card redeemed in many geographies/seconds) without slowing the checkout critical path. Capacity: 600/sec avg is modest; the hard parts are correctness under the few hot cards and the retry storm at peak. Money reconciliation is continuous: because the ledger is append-only and every debit carries an idempotency key, you can always re-derive balances and prove the books balance. Equally valid: an event-sourced ledger with periodic snapshots, or a relational store with SELECT ... FOR UPDATE / conditional UPDATE — the properties (atomic per-card debit, idempotent retries, non-negative invariant, auditable derivation) are what matter.",
  rubric: [
    {
      key: "atomic-ledger",
      title: "Atomic debits & the non-negative invariant",
      weight: 30,
      criteria:
        "Redemption is serialized per card so concurrent debits can't both read a stale balance and both succeed; the balance-can-never-go-negative invariant is enforced by the write itself (conditional update / lock / compare-and-set), not by a read-then-write race. The candidate can say exactly what happens when two checkouts hit the same card at the same instant and why exactly one wins. Separates a great answer: treating the balance as derived from an append-only ledger rather than a mutable number.",
    },
    {
      key: "idempotency",
      title: "Idempotent redemption under retries",
      weight: 25,
      criteria:
        "A retried redemption (client timeout, at-least-once delivery) produces exactly one debit. The candidate ties an idempotency key to the debit in the same atomic write and returns the prior result on replay — and can explain why an inline 'check if already applied then apply' without atomicity still double-spends. Recognizes retries are the common case, not the edge case, for money movement.",
    },
    {
      key: "storage-audit",
      title: "Storage, partitioning & reconciliation",
      weight: 25,
      criteria:
        "A durable transactional store partitioned so one card's writes serialize cheaply, with capacity math against the given scale and awareness of hot cards. Every issuance/redemption is auditable and money reconciles — balances can be re-derived and proven correct. The candidate keeps fast balance reads without letting a cached total drift from the ledger of record.",
    },
    {
      key: "fraud-security",
      title: "Fraud prevention & code security",
      weight: 20,
      criteria:
        "Codes come from a large sparse keyspace and are stored so a data leak doesn't yield spendable balances; enumeration/guessing is defeated by rate limiting and lockout per code and per client. Abnormal redemption patterns are scored off the checkout critical path rather than inline. The candidate distinguishes preventing double-spend (a correctness problem) from preventing fraud (a detection problem).",
    },
  ],
  seniorAdditions: [
    "Ledger-first, event-sourced design: the append-only log is the source of truth and the balance is a derived materialization, so reconciliation and rollback are always possible",
    "Partial redemption and refund/void flows modeled as first-class ledger entries so reversals never mutate history",
    "A stored (idempotency-key → outcome) record with a retention window, plus a plan for what happens when a retry arrives after that window expires",
    "Hot-card handling (corporate/promo cards redeemed thousands of times) without letting a single partition become a bottleneck or a lock convoy",
    "Continuous reconciliation/settlement jobs that prove total issued minus total redeemed equals outstanding liability, alerting on any drift",
  ],
  followUps: [
    "Two checkouts redeem the same $50 card at the same millisecond, each for $50. Walk me through why only one succeeds.",
    "A client redeems, times out, and retries three times. How many debits happen, and what does the client see each time?",
    "Your cached balance says $30 but the ledger sums to $20. Which is authoritative, how did they diverge, and how do you catch it?",
    "An attacker scripts balance checks against sequential codes. What stops them from finding funded cards?",
    "A card was redeemed in New York and Tokyo within ten seconds. Is that a bug, fraud, or fine — and where in the system do you decide?",
  ],
};
