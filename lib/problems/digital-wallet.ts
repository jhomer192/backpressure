import type { Problem } from "./types";

export const digitalWallet: Problem = {
  id: "digital-wallet",
  title: "Design a digital wallet",
  blurb:
    "Move money between balances so the books always balance — even under concurrent hits on the same account.",
  prompt:
    "Design the core of a digital wallet like PayPal or Venmo. Users hold a balance and send money to each other; a transfer moves funds from one user's balance to another's. The numbers have to be exactly right — no money lost, no money created — even when the same account is being debited and credited concurrently, and even when clients retry requests they aren't sure went through.",
  requirements: [
    "Store a balance per account",
    "Transfer funds between two accounts atomically",
    "Never lose or create money — balances must always reconcile",
    "Make operations idempotent so a retried transfer can't double-charge",
    "Stay correct under concurrent updates to the same balance",
  ],
  scale:
    "Hundreds of millions of accounts; peak thousands of transfers/sec; a few very hot accounts (e.g. a popular merchant) receiving thousands of credits/sec.",
  referenceArchitecture:
    "Money is modeled as an append-only, immutable double-entry ledger: every transfer writes matching debit and credit entries in a single atomic transaction, so the sum of all entries is always zero and money is never created or destroyed — a bare mutable balance counter is rejected because a lost or double-applied increment leaves nothing to reconcile against afterward. A balance is the sum of an account's entries, materialized as a running balance updated in the same transaction (or a periodic snapshot + delta replay) for read performance, but the entries — not the materialized number — remain the source of truth. A transfer A→B must be atomic and isolated: within one shard a DB transaction with proper isolation (serializable, or row locks taken in a globally consistent order to avoid deadlock) does it; across shards there is no single transaction, so it needs a saga or two-phase commit with an explicit pending/hold state and compensation — while in flight the money is neither fully in A nor B but pinned in a hold, and the resolution path must drive every in-flight transfer to exactly one terminal state (committed or fully reversed), never leaving it stranded. Idempotency is enforced with a client-supplied idempotency key stored uniquely and committed in the same transaction as the ledger entries, so a retry after an unknown outcome finds the already-committed result and returns it rather than re-applying the transfer. Hot accounts (a busy merchant taking thousands of credits/sec) are the contention problem: a single balance row updated serially becomes a lock bottleneck, so credits are either serialized through a per-account queue / single-writer or the balance is split into N summed sub-buckets re-aggregated on read — trading a hot lock for a slightly costlier balance read. Capacity: hundreds of millions of accounts shard by account_id, and peak thousands of transfers/sec is modest — the difficulty is atomicity + isolation + idempotency + auditability, not raw throughput. Continuous reconciliation jobs re-sum entries and check invariants (system-wide entries sum to zero, no balance derivable two ways) to prove no drift in production. Equally valid: an event-sourced ledger with a balance projection, or a single-writer-per-account model (actor / partitioned log) that removes locking entirely by construction.",
  rubric: [
    {
      key: "ledger",
      title: "Ledger correctness & conservation",
      weight: 30,
      criteria:
        "Money is conserved by construction: an immutable double-entry (or equivalent) record where every movement has matching debit and credit, balances are derived from or continuously reconciled against that record, and the candidate can explain how drift is detected and prevented rather than trusting a bare mutable counter.",
    },
    {
      key: "concurrency",
      title: "Atomicity, isolation & concurrency",
      weight: 30,
      criteria:
        "A transfer is all-or-nothing and safe under concurrent access to the same account: no lost updates or half-applied transfers, an explicit isolation/locking story (with deadlock avoided via lock ordering or single-writer), and correct handling of the cross-shard case where both accounts aren't in one transaction.",
    },
    {
      key: "idempotency",
      title: "Idempotency & retries",
      weight: 20,
      criteria:
        "Duplicate or retried requests never move money twice: a stable request identity (by any mechanism) makes the operation idempotent, with the dedup record committed atomically alongside the ledger effect so a crash can't apply the transfer while losing the marker (or vice versa). The candidate reasons about the ambiguous 'did it commit?' case — a client retrying after an unknown outcome — and states what the second caller is returned: the original result, not a second transfer.",
    },
    {
      key: "scale-hot",
      title: "Scale, hot accounts & reconciliation",
      weight: 20,
      criteria:
        "The design holds at hundreds of millions of accounts and a few very hot ones: partitioning by account, and a concrete plan for the hot-credit hotspot that names why a single account's balance row serializes writes (lock contention) and how the fix removes it (per-account single-writer / queue, or summed sub-buckets) — with the read-side cost of that fix acknowledged. Ongoing reconciliation/audit re-derives balances from the ledger to prove the books balance in production, treated as a routine control rather than an incident-only tool.",
    },
  ],
  seniorAdditions: [
    "Distinct available vs. pending/held balances — an authorization places a hold that reserves funds before settlement, so a balance is more than one number and a transfer can't spend money already committed elsewhere",
    "Money as integer minor units, never floats, with currency and precision explicit, and a stated rule for rounding when a transfer is split into fees or sub-amounts so the split still sums exactly",
    "Reversals, refunds, and chargebacks modeled as new compensating entries that net out the original, never as edits or deletes — history stays immutable so audit and dispute resolution can replay exactly what happened",
    "Read-your-writes on the balance right after a transfer commits, so a user who just sent money doesn't briefly see the stale amount — and awareness of the tension this creates with a lagging balance projection",
    "Reconciliation and audit as first-class controls rather than error paths: a routine job that re-derives every balance from the entries and alarms on any invariant violation, giving a provable 'the books balance' at any moment",
  ],
  followUps: [
    "A transfer's DB write commits but the client times out and retries — what stops a double charge?",
    "Two transfers touch accounts A and B in opposite order at the same time — how do you avoid deadlock?",
    "One merchant account takes 5,000 credits/sec — what's your plan for that single balance?",
    "How do you prove, at 3am, that no money has leaked out of the system?",
    "A→B spans two shards and the second leg fails — where is the money and how do you resolve it?",
  ],
};
