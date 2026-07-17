import type { Problem } from "./types";

export const keyValueStore: Problem = {
  id: "key-value-store",
  title: "Design a distributed key-value store (like Dynamo)",
  blurb:
    "Petabytes, always-available writes, no leader — so you inherit conflicting versions and have to decide what 'the value' even means.",
  prompt:
    "Design a distributed key-value store in the spirit of Dynamo: it stores key-value pairs across many machines, scales to enormous data volumes, and must accept writes even during network partitions and node failures. There is no single leader you can route writes through. Design how data is partitioned and replicated, how reads and writes stay consistent enough to be useful, what happens when two writes conflict, and how nodes agree on who is in the cluster.",
  requirements: [
    "get/put by key over a cluster spanning many machines and data volumes beyond any one host",
    "Writes must succeed even during partitions and node failures — availability over strict consistency",
    "Data is replicated so no single node's loss loses a key",
    "No single leader is the bottleneck or single point of failure for writes",
    "The hard part: with always-available writes and no leader, two conflicting versions of a key will exist — you must define how they're detected and resolved",
  ],
  scale:
    "Petabyte-scale total data; a large cluster where nodes join, leave, and fail continuously; writes that must not be rejected during partitions; per-key replication across multiple nodes and ideally multiple failure domains.",
  referenceArchitecture:
    "Keys are partitioned across the cluster by consistent hashing onto a ring, with each physical node owning many virtual nodes so load and the cost of a join/leave stay balanced — adding a node only shifts the arcs it takes over. Each key is replicated to the next N distinct nodes along the ring (preference list), ideally spanning failure domains. There is no leader: any replica can take a read or write, which is what preserves availability during partitions. Consistency is tunable per operation with quorums — with N replicas, a write waits for W acks and a read for R responses; choosing R + W > N gives read-your-writes-style overlap in the common case, while low W (e.g. W=1) maximizes write availability at the cost of consistency. Because writes can land on different replicas during a partition, the same key gets divergent versions; these are tracked with version metadata — vector clocks (or dotted version vectors) let the system tell whether one version descends from another (safe to drop) or they're true concurrent conflicts (siblings). Resolution is either last-write-wins by timestamp (simple, silently loses one write, needs synced-ish clocks) or semantic reconciliation returned to the application to merge (Dynamo's shopping-cart approach — never lose a write, push the merge to app logic); CRDTs are a modern way to make merges automatic and correct. Failures are handled with hinted handoff (a temporarily-down replica's writes are parked on another node and replayed later) for transient faults and anti-entropy (Merkle-tree replica comparison / read repair) for permanent divergence. Membership and failure detection use gossip — nodes periodically exchange state so there's no central registry — chosen precisely because a coordinator would reintroduce a single point of failure. This is a deliberate AP choice on the CAP triangle: stay available and partition-tolerant, accept eventual consistency, and make convergence a first-class mechanism. Equally valid: rendezvous hashing instead of a ring, LWW vs. vector-clock siblings vs. CRDTs depending on how much conflict loss the app tolerates, and quorum tuning anywhere along the availability/consistency spectrum.",
  rubric: [
    {
      key: "quorum-consistency",
      title: "Tunable consistency & the CAP choice",
      weight: 30,
      criteria:
        "Makes consistency a deliberate, tunable property rather than assuming strong consistency: reasons about read/write quorums (how many replicas must respond) and the overlap condition that trades latency and availability against how fresh a read is, and can trace a concrete setting to its concrete outcome (e.g. W=1 accepts a write one replica has seen, so a subsequent R=1 read may miss it). Names the CAP position taken — staying available under partition at the cost of immediate consistency — and can defend why that fits 'writes must never be rejected'.",
    },
    {
      key: "conflict-resolution",
      title: "Conflict detection & resolution",
      weight: 30,
      criteria:
        "Confronts head-on that leaderless, always-available writes produce divergent versions of a key, and has a real mechanism to detect concurrent vs. causally-ordered versions (e.g. vector clocks / version vectors) rather than assuming writes serialize. Picks a resolution strategy — last-write-wins vs. sibling reconciliation vs. CRDTs — and owns its failure mode (LWW silently drops a write; sibling merge pushes work to the app). Distinguishes 'a stale read' from 'a lost write'.",
    },
    {
      key: "partition-replication",
      title: "Partitioning & replication",
      weight: 20,
      criteria:
        "Partitions the keyspace so joins/leaves move only a bounded fraction of data and load stays balanced (consistent hashing with virtual nodes or an equivalent), and replicates each key across multiple distinct nodes/failure domains so no single loss loses data. Reasons about placement (preference list) and about rebalancing cost when the cluster changes.",
    },
    {
      key: "membership-failure",
      title: "Membership & failure handling",
      weight: 20,
      criteria:
        "Nodes agree on cluster membership without a central coordinator that would be a single point of failure (e.g. gossip-based membership and failure detection), and transient/permanent failures converge rather than corrupt: temporary outages don't reject writes (e.g. hinted handoff) and divergent replicas are reconciled in the background (e.g. read repair / anti-entropy). Treats convergence as an active mechanism, not an assumption.",
    },
  ],
  seniorAdditions: [
    "Uses hinted handoff for transient failures and Merkle-tree anti-entropy / read repair for permanent divergence, and can say which handles what",
    "Reaches for CRDTs or dotted version vectors to make conflict merges automatic and correct rather than dumping siblings on every app",
    "Reasons about clock skew undermining last-write-wins and why that makes LWW quietly dangerous for real writes",
    "Discusses tuning N/R/W per workload — and even per request — to move along the availability/consistency curve intentionally",
    "Handles hot partitions and skewed keys, and the coordination cost of scaling the ring under continuous membership change",
  ],
  followUps: [
    "During a partition, the same key gets written on both sides. When the partition heals, what are the two versions and how do you decide which survives — or do you keep both?",
    "You use last-write-wins with wall-clock timestamps. Two nodes' clocks differ by two seconds. What write just silently vanished?",
    "You set W=1 for fast writes. What consistency did you just give up, and when does a reader notice?",
    "A node was down for ten minutes and comes back. How does it catch up on writes it missed without anyone rejecting those writes while it was gone?",
    "Who decides a node is dead, and what stops that decision from needing a central coordinator?",
  ],
};
