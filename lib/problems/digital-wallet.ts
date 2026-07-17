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
    "Money is modeled as an append-only, immutable double-entry ledger: every transfer writes matching debit and credit entries in a single atomic transaction, so the sum of all entries is always zero and money is never created or destroyed. A balance is the sum of an account's entries, materialized as a running balance updated in the same transaction (or a periodic snapshot + delta) for read performance. A transfer A→B must be atomic and isolated: within one shard, a DB transaction with proper isolation (serializable, or row locks taken in a consistent order to avoid deadlock) does it; across shards it needs a saga or two-phase commit with a pending/hold state and compensation. Idempotency is enforced with a client-supplied idempotency key stored uniquely, so a retry returns the original result rather than re-applying the transfer. Hot accounts (a busy merchant) are the contention problem — serialize credits through a per-account queue, or split the balance into summed sub-buckets, to avoid a single-row lock bottleneck. Capacity: hundreds of millions of accounts shard by account_id; the ledger is the source of truth and continuous reconciliation jobs re-sum entries to detect drift. The real difficulty is atomicity + isolation + idempotency, not raw throughput. Equally valid: an event-sourced ledger with a balance projection, or a single-writer-per-account model (actor/partitioned log) that removes locking entirely.",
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
        "Duplicate or retried requests never move money twice: a stable request identity by any mechanism makes the operation idempotent, and the candidate reasons about the ambiguous 'did it commit?' case where a client retries after an unknown outcome.",
    },
    {
      key: "scale-hot",
      title: "Scale, hot accounts & reconciliation",
      weight: 20,
      criteria:
        "The design holds at hundreds of millions of accounts and a few very hot ones: partitioning by account, a concrete plan for the hot-credit contention hotspot, and ongoing reconciliation/audit that proves the books balance in production.",
    },
  ],
  seniorAdditions: [
    "Distinct pending/authorized vs. settled states (holds) rather than a single balance number",
    "Money stored as integer minor units (no floats), with currency and precision handled explicitly",
    "An immutable audit trail sufficient for disputes and compliance",
    "Reversals and chargebacks as compensating entries, never edits or deletes of history",
    "Read-your-writes on the balance immediately after a transfer completes",
  ],
  followUps: [
    "A transfer's DB write commits but the client times out and retries — what stops a double charge?",
    "Two transfers touch accounts A and B in opposite order at the same time — how do you avoid deadlock?",
    "One merchant account takes 5,000 credits/sec — what's your plan for that single balance?",
    "How do you prove, at 3am, that no money has leaked out of the system?",
    "A→B spans two shards and the second leg fails — where is the money and how do you resolve it?",
  ],
};
