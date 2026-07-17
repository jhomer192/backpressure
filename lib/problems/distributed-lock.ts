import type { Problem } from "./types";

export const distributedLock: Problem = {
  id: "distributed-lock",
  title: "Design a distributed lock service",
  blurb:
    "Mutual exclusion across processes where the real enemy isn't contention — it's a stalled holder who thinks it still owns the lock.",
  prompt:
    "Design a distributed lock service that lets processes across many machines coordinate exclusive access to a shared resource — only one holder at a time. Clients acquire a named lock, do work, and release it. It's used for safety-critical mutual exclusion, so correctness matters more than throughput. Design how the lock is granted, what happens when a holder crashes without releasing, and how you prevent a client that thinks it holds the lock — but doesn't — from corrupting the resource.",
  requirements: [
    "Acquire/release a named lock so at most one client holds it at a time",
    "A crashed or disconnected holder must not block the lock forever — it has to be reclaimable",
    "Prevent a client that lost the lock (but doesn't know it) from acting as if it still holds it",
    "Survive failure of a lock-service node without losing the mutual-exclusion guarantee",
    "The hard part: process pauses (GC, scheduling), clock skew, and network delays mean a holder can believe it's inside the lock long after its lease expired",
  ],
  scale:
    "Many clients contending for locks across a fleet; safety-critical, so a single moment of two simultaneous holders can corrupt data; lock operations are far less frequent than the data operations they guard, so correctness dominates raw throughput.",
  referenceArchitecture:
    "The lock service itself must be a fault-tolerant, consistent (CP) coordination layer — a small replicated cluster running a consensus protocol (e.g. Raft/Paxos, as in ZooKeeper/etcd) so that granting a lock is a linearizable decision agreed by a majority; this is why a single service node's failure doesn't split the lock. A lock is a key with a single owner; acquisition is a consensus-backed compare-and-set. To keep a crashed holder from blocking forever, locks are leases with a TTL: the holder must renew (heartbeat) to keep it, and if it stops renewing the lease expires and the lock frees. The subtle and most important part: a lease expiring does not make the old holder stop believing it holds the lock. A stop-the-world GC pause, a scheduling stall, or a network delay can freeze a holder past its lease; the service grants the lock to someone else; then the frozen holder wakes and proceeds to write — two 'holders' at once. Lease TTLs cannot fix this because it's a timing race, not a duration you can pick, and clock skew between client and server makes any purely time-based reasoning unsafe. The correct defense is fencing tokens: each grant carries a monotonically increasing number, the client passes it to the protected resource on every operation, and the resource rejects any token lower than the highest it has seen — so a stale holder's writes are refused even though it still 'has' the lock. This pushes the final safety check to the resource and makes correctness independent of clocks and pauses. Capacity is a non-issue relative to correctness: lock ops are modest, and the consensus quorum bounds throughput but that's acceptable. Equally valid: any linearizable store with a compare-and-set and a fencing/version number (etcd, ZooKeeper, Chubby-style); what is NOT equivalent is a lock built on a single non-consensus node or a timeout-only scheme with no fencing — the candidate should recognize why.",
  rubric: [
    {
      key: "fencing-safety",
      title: "Safety under pauses — fencing",
      weight: 35,
      criteria:
        "Recognizes the core hazard: a lease can expire while the old holder is paused (GC/scheduling/network) and unaware, so two clients can believe they hold the lock at once — and that no TTL value fixes a timing race. Proposes a mechanism that makes a stale holder's actions harmless at the resource — a monotonic fencing token (or version/epoch) the resource checks and rejects if stale — pushing the final guarantee past the lock itself. This is the difference between a correct design and one that looks correct until it corrupts data.",
    },
    {
      key: "consensus-exclusion",
      title: "Correct mutual exclusion & fault tolerance",
      weight: 25,
      criteria:
        "The grant decision is made by a fault-tolerant, linearizable/consensus-backed layer so that a single service node failing cannot produce two holders (no reliance on one node, no split-brain). Understands why a lock needs strong consistency (CP) rather than an available-but-divergent store, and that 'at most one holder' is a consensus problem, not a best-effort flag.",
    },
    {
      key: "lease-liveness",
      title: "Leases, TTL & liveness",
      weight: 20,
      criteria:
        "A crashed or partitioned holder cannot wedge the lock forever: locks are time-bounded leases with renewal/heartbeat, and expiry reclaims them. Reasons about the trade in choosing the TTL — too short risks losing the lock during a normal hiccup, too long delays recovery from a real crash — and treats this as a liveness knob distinct from the safety guarantee. Recognizes that a holder whose renewal fails must assume it has already lost the lock and stop touching the resource, rather than racing to finish.",
    },
    {
      key: "failure-reasoning",
      title: "Reasoning about the failure modes",
      weight: 20,
      criteria:
        "Explicitly reasons about the adversarial timing cases — clock skew between client and service, GC/stop-the-world pauses, message delay and reordering — and shows why naive answers (just use a TTL, just trust the client's clock, just re-check before writing) still admit a two-holder window. Argues about correctness under worst-case timing rather than assuming the happy path.",
    },
  ],
  seniorAdditions: [
    "Pushes the fencing check into the protected resource itself, so safety holds even if the lock service and client disagree about who holds the lock",
    "Reasons about client-side clock skew and refuses to make safety depend on synchronized clocks — only monotonic tokens and consensus ordering",
    "Discusses lease renewal strategy and what a client must do when a renewal fails mid-work (stop touching the resource immediately, not finish the write)",
    "Distinguishes locks-for-efficiency (occasional double-work is fine, fencing optional) from locks-for-correctness (fencing mandatory) and designs accordingly",
    "Considers reentrancy, lock-acquisition fairness/starvation, and the thundering herd when a popular lock is released",
  ],
  followUps: [
    "A client acquires the lock, then its process stops-the-world for 30 seconds. The lease expires, someone else acquires it, then the first client wakes up and writes. Both thought they held the lock. What in your design stops corruption?",
    "You made the lease TTL longer to avoid false expirations. What did that cost you when a holder actually crashes?",
    "The client's clock is 5 seconds ahead of the lock service's. Where does that bite you?",
    "Why isn't a single Redis node with SET-if-not-exists and an expiry a correct lock for safety-critical work?",
    "A client's lease renewal fails because of a network blip, but the client is still running and mid-write. What must it do, and why is 'finish the write and retry' wrong?",
  ],
};
