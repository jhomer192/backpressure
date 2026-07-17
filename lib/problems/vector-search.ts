import type { Problem } from "./types";

export const vectorSearch: Problem = {
  id: "vector-search",
  title: "Design a vector (similarity) search system",
  blurb:
    "Finding the nearest neighbors to a query embedding among a billion vectors in milliseconds — by giving up exact answers for approximate ones, and tuning exactly how much recall you trade for latency.",
  prompt:
    "Design a system that, given a query embedding (a high-dimensional vector representing an image, a piece of text, a product, or a user), returns the most similar items from a very large corpus of embeddings in a few milliseconds to tens of milliseconds. It powers things like semantic search, retrieval for RAG, and 'find similar' features. The corpus is huge and grows continuously — new items are added and old ones removed or re-embedded — so results must stay fresh without rebuilding the world. An exact scan of every vector per query is far too slow, so the system returns approximate results, and the operators need to control the tradeoff between how good the results are and how fast/cheap the query is.",
  requirements: [
    "Given a query vector, return the top-K most similar items by a distance/similarity metric with low latency",
    "Scale to a very large, high-dimensional corpus that can't be exhaustively scanned per query",
    "Expose and let operators tune the recall vs. latency/cost tradeoff",
    "Handle continuous updates — inserts, deletes, re-embeddings — keeping results fresh without full rebuilds",
    "Support filtered similarity search (nearest neighbors that also satisfy metadata predicates)",
  ],
  scale:
    "Hundreds of millions to billions of vectors, hundreds to thousands of dimensions each, single-digit-to-tens-of-ms p99 query latency, thousands of queries/sec, and a continuous stream of inserts/updates/deletes",
  referenceArchitecture:
    "The foundational move is approximate nearest neighbor (ANN) search instead of exact brute force: computing the true top-K requires comparing the query against every vector (linear in corpus size × dimensions), which is impossible at billions of vectors in milliseconds, so the system builds an index that finds ALMOST the nearest neighbors by examining only a small fraction of the corpus. Two dominant index families: graph-based (HNSW — a navigable small-world graph you greedy-walk toward the query, excellent recall/latency, higher memory) and partition/quantization-based (IVF — cluster vectors into cells and only scan the few cells nearest the query; often combined with product quantization (PQ) to compress vectors so far more fit in memory). Both expose the central knob: how much of the index you explore (graph ef / candidate list size, or number of IVF cells probed) trades recall against latency and cost — more exploration finds more of the true neighbors but touches more data. That recall/latency dial is a first-class operational property, tuned per workload and measurable against an exact ground-truth sample. The corpus is sharded across nodes (each holds a partition of vectors + its index); a query fans out to all shards (or a routed subset), each returns its local top-K, and results are merged to a global top-K — a scatter-gather. For scale, quantization/compression (PQ, scalar quantization) reduces memory and speeds distance computations at some recall cost, and a common pattern is a coarse ANN pass followed by a re-ranking pass that recomputes exact distances on full-precision vectors for the top candidates to recover precision cheaply. Updates are the hard part because these indexes aren't naturally mutable: inserts are handled by adding to the graph/cells (HNSW supports incremental insert; IVF assigns to a cell), deletes via tombstones/soft-delete filtered at query time, and drift from many mutations is repaired by periodic background rebuild/compaction of segments — often an LSM-like scheme where a small, fresh, writable segment absorbs recent changes and is periodically merged into large immutable indexed segments, so new items are searchable quickly without rebuilding the whole index. Filtered search (metadata predicates + similarity) is genuinely tricky: pre-filtering (restrict candidates then search) vs post-filtering (search then filter) each degrade — post-filtering can return too few after filtering, pre-filtering can be slow or break the index's graph connectivity — so real systems combine approaches or maintain filter-aware indexes. Capacity: at a billion 768-dim float32 vectors, raw storage is ~3TB, forcing sharding and/or quantization to fit in RAM; per-query work is a graph walk or a few cell scans (thousands of comparisons, not a billion), which is what buys single-digit-ms latency. Equally valid: HNSW vs IVF-PQ vs DiskANN (SSD-resident graphs) vs ScaNN; a managed vector DB vs a library (FAISS/hnswlib) embedded in your own service; the non-negotiables are ANN over brute force, an explicit tunable recall/latency tradeoff, sharded scatter-gather at scale, and a real story for incremental updates and deletes without full rebuilds.",
  rubric: [
    {
      key: "ann-index",
      title: "Approximate indexing over brute force",
      weight: 30,
      criteria:
        "The design uses an approximate nearest-neighbor index (graph-based or partition/quantization-based) that examines only a small fraction of the corpus per query, and the candidate can justify why exact brute-force search over the whole corpus can't meet the latency budget at this scale — and roughly how the chosen index avoids scanning everything.",
    },
    {
      key: "recall-latency-tradeoff",
      title: "Recall vs. latency/cost tradeoff",
      weight: 25,
      criteria:
        "The candidate treats result quality (recall) as an explicit, tunable dial traded against latency and cost — more index exploration finds more true neighbors but costs more — and can describe how they'd set and measure it (e.g. against an exact ground-truth sample) rather than treating ANN results as simply 'correct'.",
    },
    {
      key: "scale-memory",
      title: "Sharding, memory & scale",
      weight: 20,
      criteria:
        "Scales beyond one node: the corpus is sharded with per-shard indexes and queries scatter-gather then merge to a global top-K, and the candidate reasons about the memory footprint of billions of high-dimensional vectors and uses compression/quantization (and/or optional exact re-ranking of top candidates) to fit and stay fast.",
    },
    {
      key: "updates-freshness",
      title: "Updates, deletes & freshness",
      weight: 25,
      criteria:
        "New and changed items become searchable without rebuilding the whole index — incremental insert plus tombstone/soft-delete for removals, with periodic background compaction/rebuild to repair drift (e.g. a fresh writable segment merged into large immutable ones). Candidate acknowledges these indexes aren't naturally mutable and that filtered similarity search (metadata + vector) forces a pre- vs post-filter tradeoff.",
    },
  ],
  seniorAdditions: [
    "A coarse ANN pass followed by exact re-ranking on full-precision vectors for the top candidates, recovering precision lost to quantization at low cost",
    "SSD/disk-resident indexes (DiskANN-style) to serve corpora larger than RAM, and the latency tradeoff that entails",
    "Filter-aware indexing or hybrid pre/post-filtering that stays correct and fast when metadata predicates are highly selective",
    "Hybrid retrieval combining vector similarity with lexical/keyword signals, and score fusion across the two",
    "Monitoring recall drift as the corpus mutates, plus a re-embedding/migration path when the embedding model itself changes (the whole index becomes stale)",
  ],
  followUps: [
    "Your index returns the 'top 10' but two of them aren't actually in the true top 10. Is that a bug? How do you decide whether it's acceptable, and how do you measure it?",
    "Latency is fine but recall is too low for RAG. What knob do you turn, and what does it cost you?",
    "A billion 768-dimensional float vectors won't fit in memory on one machine. Walk me through how you make queries still land in single-digit milliseconds.",
    "A user wants 'similar products, but only in-stock and under $50.' Why is that harder than plain similarity search, and how do you do it?",
    "You re-train the embedding model. What happens to your existing index, and how do you roll out the new embeddings without downtime?",
  ],
};
