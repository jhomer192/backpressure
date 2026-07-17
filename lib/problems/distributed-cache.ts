import type { Problem } from "./types";

export const distributedCache: Problem = {
  id: "distributed-cache",
  title: "Design a distributed cache (like Redis/Memcached)",
  blurb:
    "Terabytes of hot data spread across nodes at millions of ops/sec — where the rebalancing, the hot key, and the stale entry are what actually hurt.",
  prompt:
    "Design a distributed in-memory cache that applications use to serve reads faster than their backing databases. Clients do get and set by key; the working set is far larger than any single machine's memory, so it spans a cluster. Design how keys are placed across nodes, what happens when memory fills up, what happens when a node dies, and how the cache stays coherent with the source of truth behind it.",
  requirements: [
    "get/set by key with very low latency, backed by a cluster of memory nodes",
    "The dataset exceeds one machine's RAM, so keys must be distributed across nodes",
    "Adding or removing a node must not force re-homing most of the keyspace",
    "Survive individual node failures without losing the whole cache or stalling clients",
    "The hard part: a few keys get disproportionate traffic (hot keys), and cached entries must not drift arbitrarily far from the source of truth",
  ],
  scale:
    "Terabytes of hot working set (well beyond a single host); millions of operations/sec aggregate; individual 'celebrity' keys can draw a hugely outsized share of reads; nodes fail routinely at cluster scale.",
  referenceArchitecture:
    "Keys are partitioned across nodes with consistent hashing (ideally with virtual nodes / many tokens per physical node) so the ring stays balanced and adding or removing a node only remaps keys in the adjacent arc — roughly 1/N of the keyspace — instead of reshuffling everything the way plain modulo-hashing would. A client library or a routing tier maps a key to its owning node(s). Each node is an in-memory store with an eviction policy (LRU/LFU or approximations) to keep memory bounded as it fills; entries carry TTLs so staleness is bounded even without explicit invalidation. Availability comes from replication — each shard has one or more replicas so a node death doesn't create a hole; reads can be served from replicas, and a failed primary is replaced by promoting a replica, with the trade that async replication can serve slightly stale data. Coherence with the backing store is the genuinely hard part and is usually a chosen weakness: common patterns are cache-aside with TTLs (accept bounded staleness), or explicit invalidation/write-through on updates (stronger coherence, more coupling and cost) — the candidate should pick a point on that spectrum and own its failure mode. Hot keys defeat sharding because all the traffic for one key lands on one node regardless of how evenly the ring is balanced; mitigations include replicating hot keys across multiple nodes, adding a small client-side/near cache in front, or key-splitting, plus stampede protection (request coalescing, TTL jitter) so an expiring hot key doesn't dogpile the origin. Capacity: TB working set over per-node RAM sets the node count; millions of ops/sec over that fleet is fine per node until a single hot key concentrates a large fraction on one — which is exactly why hot-key handling is load-bearing. Equally valid: rendezvous (HRW) hashing instead of a ring, a proxy/router tier vs. a smart client, and LFU/segmented-LRU/2Q variants for eviction.",
  rubric: [
    {
      key: "sharding",
      title: "Key placement & rebalancing",
      weight: 30,
      criteria:
        "Distributes keys so that adding or removing a node remaps only a small fraction of the keyspace, not most of it — and can explain why a naive modulo-by-node-count scheme forces a near-total reshuffle. Reasons about load balance across nodes (e.g. virtual nodes / multiple tokens or an equivalent) rather than assuming a hash spreads keys evenly by itself.",
    },
    {
      key: "hot-key-coherence",
      title: "Hot keys & coherence with the source",
      weight: 30,
      criteria:
        "Recognizes that balanced sharding does nothing for a single overheated key — all its traffic hits one owner — and offers a real mitigation (replicating/splitting the key, a near cache, coalescing). Separately, picks a coherence stance between the cache and its backing store (TTL-bounded staleness vs. explicit invalidation/write-through) and can state exactly what goes stale or gets lost under their choice. Includes stampede protection for a popular key expiring.",
    },
    {
      key: "replication",
      title: "Replication & availability under failure",
      weight: 20,
      criteria:
        "A node death does not blackhole a shard or stall clients: each shard's contents survive one node's loss (redundant copies, or fast rebuild from origin), and failover — promotion, rerouting, or re-replication — keeps requests flowing. The candidate owns the consistency cost of their choice (e.g. asynchronously-updated copies can serve slightly stale data) and distinguishes 'cache miss, refill from origin' from 'data loss'. Reasons about the thundering-herd on the origin when a node's worth of cache vanishes at once.",
    },
    {
      key: "eviction",
      title: "Eviction & memory management",
      weight: 20,
      criteria:
        "Keeps per-node memory bounded with a sensible eviction policy suited to the access pattern (recency/frequency or an approximation) and uses TTLs to bound staleness. Reasons about the trade between eviction accuracy and overhead, and about what a low hit rate does to the origin — treating the cache's job as protecting the backing store, not just storing bytes.",
    },
  ],
  seniorAdditions: [
    "Adds a small client-side/near cache for the hottest keys so celebrity traffic never even reaches the shard owner",
    "Protects the origin from stampedes on a hot key's expiry with request coalescing and TTL jitter, and reasons about correlated expiry",
    "Thinks about the failure blast radius: when a node dies, that slice of misses hits the backing DB at once — pre-warming, staggered TTLs, or read-through throttling",
    "Reasons about consistency during rebalancing — the window where a key's owner changes and requests could hit the old or new node",
    "Considers write-heavy vs. read-heavy workloads and how that shifts the eviction and replication choices",
  ],
  followUps: [
    "One key gets 40% of all reads. Your ring is perfectly balanced. Why doesn't that help, and what do you do?",
    "You add a node to a 100-node cluster. Exactly which keys move, and what fraction?",
    "A node dies. Walk me through what clients experience in the next second and what it does to the database behind you.",
    "The app updates a row in the DB. What makes the cached copy stop being wrong, and how wrong can it get in the meantime?",
    "Memory is full and a set comes in. What gets evicted, and how do you decide without scanning everything?",
  ],
};
