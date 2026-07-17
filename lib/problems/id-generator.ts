import type { Problem } from "./types";

export const idGenerator: Problem = {
  id: "id-generator",
  title: "Design a distributed unique ID generator",
  blurb:
    "Unique, roughly time-ordered 64-bit IDs at massive rate with no central bottleneck — where clock skew and node identity are the traps.",
  prompt:
    "Design a service that hands out unique IDs for use as primary keys across a large distributed system. IDs must be globally unique, must fit in 64 bits, and should be roughly sortable by creation time so they're useful for ordering and range scans. It has to generate IDs at very high rate across many machines without a single coordination point becoming a bottleneck, and it has to keep working correctly when clocks drift, nodes restart, and machines are added or removed. Design the ID structure, how uniqueness is guaranteed without per-ID coordination, and how you survive clock and node-identity problems.",
  requirements: [
    "Generate globally unique IDs, no collisions ever",
    "IDs fit in 64 bits and are roughly ordered by generation time (k-sortable)",
    "Very high generation rate with no central allocator on the per-ID critical path",
    "Correct behavior under clock skew, backward clock jumps, and node restarts",
    "Handle node identity assignment as the fleet scales up and down",
  ],
  scale:
    "Tens of thousands of IDs/sec per node across thousands of nodes (millions/sec aggregate); IDs used as DB primary keys so ordering affects index locality; nodes restart, VMs get recycled, and NTP occasionally steps the clock backward.",
  referenceArchitecture:
    "The canonical approach is a Snowflake-style composite 64-bit ID partitioned into bit fields: a timestamp (milliseconds since a custom epoch) in the high bits, a node/worker id in the middle, and a per-millisecond sequence counter in the low bits. Putting the timestamp in the high bits makes IDs monotonic-ish by time across the fleet (k-sortable — globally ordered to the resolution of the timestamp, locally exact per node), which is what gives good index locality. Uniqueness needs no per-ID coordination because the tuple (timestamp, nodeId, sequence) is unique by construction: within one node, one millisecond, the sequence counter disambiguates up to 2^seqbits IDs; across nodes the nodeId disambiguates; across time the timestamp does. The only global coordination is assigning each node a unique nodeId — done once at startup via a coordination service, a lease, or an allocation from a registry — and this is off the per-ID path. Bit budget is a real design lever: e.g. 41 bits timestamp (~69 years from epoch), 10 bits node (1024 nodes), 12 bits sequence (4096 IDs/ms/node ≈ 4M/sec/node) — the candidate should show they can trade these (more nodes vs. more per-node throughput vs. longer epoch life). Clock skew is the classic trap: if the sequence for the current millisecond is exhausted, the generator waits for the next millisecond (spin/block) rather than reusing; if the clock jumps backward, generating IDs with an earlier timestamp risks collisions with already-issued IDs, so the generator must refuse to go backward — either wait until wall clock catches up to the last-issued timestamp, or track and advance a monotonic 'last timestamp' and reject/stall on regression. Node restart must not reissue: either persist the last timestamp, or ensure the node can't come back with the same nodeId within the same millisecond, or wait out the clock. Capacity: with 12 sequence bits a node does ~4M IDs/sec; the fleet scales by node count with zero coordination per ID, which is the whole point. Equally valid alternatives with explicit trade-offs: a central ticket/range-allocation server that hands out blocks of ids (batches amortize coordination, but reordering across allocators loses strict time-sort), UUIDv7 / ULID (128-bit, time-prefixed, no node coordination at all — but doesn't fit 64 bits), and DB auto-increment / sequence blocks (simple, but the allocator is a scaling and availability bottleneck). The design should justify why the chosen scheme meets uniqueness + rough ordering + no-bottleneck simultaneously.",
  rubric: [
    {
      key: "uniqueness-structure",
      title: "ID structure & coordination-free uniqueness",
      weight: 30,
      criteria:
        "Guarantees uniqueness by construction without coordinating on every ID — typically by composing an ID from fields (time component + node identity + per-node counter) whose combination is unique, so collisions are impossible rather than merely unlikely. Candidate can explain precisely why no two IDs collide across the three axes (same node/same instant, different nodes, different instants) and keeps all per-ID work local to the generating node.",
    },
    {
      key: "ordering-bitbudget",
      title: "Rough time-ordering & bit budgeting",
      weight: 25,
      criteria:
        "Makes IDs sortable by creation time (a time component in the high-order position) and reasons about what 'roughly ordered' means across nodes vs. within a node, connecting it to why ordering matters (index locality / range scans). Treats the 64-bit budget as a real constraint and trades its fields deliberately — time range vs. node count vs. per-node throughput — showing the math rather than hand-waving 'plenty of bits'.",
    },
    {
      key: "clock-safety",
      title: "Clock skew & backward-time safety",
      weight: 25,
      criteria:
        "Identifies clock movement as the core hazard and refuses to issue an ID that could collide with an already-issued one: on sequence exhaustion within a time unit it waits rather than reusing, and on a backward clock jump it does NOT emit earlier-stamped IDs — it stalls, advances a monotonic last-seen time, or otherwise refuses to regress. Candidate reasons about NTP steps and monotonic vs. wall clocks rather than assuming clocks are perfect.",
    },
    {
      key: "node-identity",
      title: "Node identity & lifecycle",
      weight: 20,
      criteria:
        "Assigns each generator a unique identity safely and keeps that assignment off the per-ID hot path — via a registry/lease/coordination step at startup, not per request. Handles the fleet changing: nodes added/removed, VMs recycled, and especially a node restarting without reissuing IDs it may have already handed out (persist last timestamp, wait out the clock, or guarantee a fresh identity). Reasons about what happens if two nodes ever share an id.",
    },
  ],
  seniorAdditions: [
    "A monotonic-clock-based last-timestamp guard so a wall-clock step backward can never produce a colliding or out-of-order ID, with an explicit stall policy",
    "Batch/range pre-allocation to a node so a coordination service outage doesn't stop ID generation for a while",
    "Comparing the 64-bit Snowflake scheme against 128-bit UUIDv7/ULID and articulating exactly what the extra 64 bits buy (no node coordination) vs. cost (key size, index bloat)",
    "Graceful nodeId space exhaustion / reuse as the fleet grows past the node-bit budget, and how leases prevent reuse-while-live",
    "Reasoning about the custom epoch choice and what happens as the timestamp field approaches exhaustion decades out",
  ],
  followUps: [
    "NTP steps a node's clock backward by 2 seconds. What does your generator do for the next 2 seconds, and why can't it just keep emitting IDs?",
    "A node exhausts its per-millisecond sequence. What happens to the next request?",
    "A node crashes and restarts 5ms later with the same node id. Can it reissue an ID? How do you know?",
    "You need IDs to be strictly increasing globally, not just roughly. What does that cost, and would you still avoid a central allocator?",
    "Why 64 bits and not a 128-bit UUID? What did you give up, and what did you gain?",
  ],
};
