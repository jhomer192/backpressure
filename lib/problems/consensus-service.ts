import type { Problem } from "./types";

export const consensusService: Problem = {
  id: "consensus-service",
  title: "Design a coordination / consensus service (like ZooKeeper or etcd)",
  blurb:
    "The primitive everything else leans on: leader election, locks, and watches — where a lock that survives a network partition is the difference between correct and catastrophic.",
  prompt:
    "Design the coordination service that other distributed systems rely on for the hard parts they don't want to build themselves: electing a leader, holding a distributed lock, storing small amounts of critical config, and notifying clients when that state changes. It must stay correct through node failures and network partitions — a lock must never be held by two clients at once, an elected leader must be unique — and it must offer strong (linearizable) reads of the coordination state. Design the replication and agreement mechanism, how the primitives (leader election, locks, watches) are built on top, and how you keep them safe under partition.",
  requirements: [
    "Store small, critical coordination state replicated across nodes, surviving minority node failure",
    "Provide linearizable reads and writes to that state — no stale-read surprises for coordination decisions",
    "Build leader election such that at most one leader is recognized at a time",
    "Build distributed locks that are never held by two clients simultaneously",
    "Provide watches: clients are notified when the state they care about changes",
    "Stay safe under network partitions — never violate mutual exclusion or elect two leaders, even if it means becoming unavailable",
  ],
  scale:
    "A small replicated cluster (typically 3–5 nodes) coordinating thousands of client processes; coordination state is small (megabytes) but writes must be agreed by a quorum; read-heavy (watches + reads greatly outnumber writes); must tolerate the loss of a minority of nodes with zero data loss.",
  referenceArchitecture:
    "At the core is a replicated state machine kept consistent by a consensus/agreement protocol (Raft or a Paxos variant / Zab). A small odd-sized cluster (3 or 5) runs an elected protocol-leader; every write is proposed by that leader, appended to a replicated log, and considered committed only once a majority quorum has durably persisted it — so a committed write survives the loss of any minority, and the log order gives every replica the same sequence of state transitions. Quorum is what makes partitions safe: only the side of a partition holding a majority can make progress, so the minority side cannot commit writes or elect a competing leader — the system chooses consistency over availability (CP) and the minority becomes unavailable rather than divergent. Linearizable reads require care: a naive read from a replica can be stale, so reads are served by the leader after confirming it still holds leadership (a read-lease or a quorum round / ReadIndex), guaranteeing the read reflects all prior committed writes. The user-facing primitives are built on this consistent, ordered store: state is a small hierarchical namespace of keys/nodes, some ephemeral (tied to a client session) and some sequential (monotonic naming). Leader election = clients each try to create the same ephemeral+sequential key; the lowest sequence wins and is leader; if that client's session dies, its ephemeral key vanishes and the next in line is notified — so at most one leader exists because agreement on the key is linearizable. Distributed lock = the same pattern: acquiring the lock is creating a key; mutual exclusion holds because the create is agreed by quorum and the key is ephemeral, so a crashed lock-holder's session expiry releases the lock — no two holders because the create is serialized through consensus. Sessions with heartbeats/timeouts are the liveness mechanism: an ephemeral key's owner must keep its session alive, and session loss is how the system reclaims locks/leadership from dead or partitioned-away clients. Watches let clients register interest and get a notification on change instead of polling, which is what makes election/lock handoff prompt. The subtle correctness trap is the lock + long pause / partition: a client can believe it holds a lock, get paused (GC, partition) past its session timeout, have the lock reassigned, then wake up and act — so real safety requires fencing tokens (a monotonically increasing number handed out with the lock, checked by the resource) so a stale holder's writes are rejected. Capacity: writes are quorum-bound so throughput is modest (this is coordination, not bulk data); reads scale with leader read-leases or observer/learner replicas that don't vote; the cluster is deliberately small because quorum latency grows with size. Equally valid: Raft vs. Multi-Paxos vs. Zab, read-lease vs. ReadIndex for linearizable reads, and learner/observer nodes to scale reads without enlarging the voting quorum.",
  rubric: [
    {
      key: "partition-safety",
      title: "Safety under partition & failure",
      weight: 35,
      criteria:
        "Understands that the entire value of the service is being correct when the network isn't: under a partition it refuses to let a minority make progress, so mutual exclusion and single-leadership are never violated even at the cost of availability (a deliberate consistency-over-availability choice). The candidate can articulate the classic hazard — a client that believes it holds a lock, pauses or is partitioned past its session, and wakes to act on stale belief — and defends against it (fencing tokens / generation numbers checked at the resource), not just session timeouts. This is what separates someone who's used such a system from someone who's reasoned about why it's hard.",
    },
    {
      key: "consensus-replication",
      title: "Replicated agreement & durability",
      weight: 30,
      criteria:
        "Keeps replicas consistent via a quorum-based agreement protocol over an ordered log: a write is committed only when a majority has durably accepted it, so committed state survives minority loss and every replica applies the same transitions in the same order. Candidate explains why majority quorum is what makes both durability and partition-safety work, and reasons about the protocol-leader's role and re-election, rather than treating 'replicate it' as a black box.",
    },
    {
      key: "linearizable-reads",
      title: "Linearizable reads",
      weight: 15,
      criteria:
        "Recognizes that coordination decisions can't tolerate stale reads and provides reads that reflect all prior committed writes — not a naive read from a possibly-behind replica. Candidate names a concrete mechanism (leader confirms it still leads via lease or quorum round before answering) and understands the latency it costs, and why a plain follower read is unsafe for coordination.",
    },
    {
      key: "primitives",
      title: "Coordination primitives on top",
      weight: 20,
      criteria:
        "Builds leader election, locks, and watches on the consistent store and shows why each inherits its safety from the underlying agreement: at-most-one-leader / mutual exclusion follow from the acquire being serialized through consensus, ephemeral session-bound state is how a dead or disconnected client's lock/leadership is reclaimed, and watches/notifications drive prompt handoff instead of polling. Candidate ties session/heartbeat liveness to correct reclamation.",
    },
  ],
  seniorAdditions: [
    "Fencing tokens handed out with every lock and validated at the protected resource, so a paused/partitioned stale lock-holder's writes are rejected even after it wakes up",
    "Observer/learner replicas that replicate but don't vote, scaling reads and cross-region presence without enlarging the quorum and slowing writes",
    "Explicit reasoning about session-timeout tuning: too short causes false lock loss under GC pauses, too long delays reclamation of genuinely dead clients",
    "Snapshotting/log compaction so the replicated log doesn't grow without bound, and how a lagging or new replica catches up from a snapshot",
    "Cluster membership changes (adding/removing voters) done safely via joint-consensus so quorum is never ambiguous mid-reconfiguration",
  ],
  followUps: [
    "A client acquires a lock, then its process freezes for 30 seconds in GC. Meanwhile its session expires and another client takes the lock. The first client wakes up and writes. What went wrong, and how do you prevent the damage?",
    "The cluster splits 2-and-3. What can each side do? What can't it? Why is that the correct behavior?",
    "A client reads a value from the nearest replica to decide who the leader is. Why might that be wrong, and how do you make the read safe?",
    "Why is the cluster 3 or 5 nodes and not 100? What gets worse as you add voting members?",
    "A committed write is on the leader and one follower, then the leader dies. Is that write safe? Walk me through why.",
  ],
};
