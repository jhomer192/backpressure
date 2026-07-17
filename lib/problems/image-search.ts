import type { Problem } from "./types";

export const imageSearch: Problem = {
  id: "image-search",
  title: "Design reverse image search",
  blurb:
    "Find visually similar images from a query picture — embeddings, an approximate-nearest-neighbor index, and near-duplicate collapse.",
  prompt:
    "Design a reverse image search system: a user uploads an image, and we return visually similar images from a large corpus — the same object, scene, or near-duplicates, not a keyword match. It has to search billions of images quickly, rank results by visual similarity, and avoid returning ten copies of the same picture. Design the indexing pipeline and the query path.",
  requirements: [
    "Accept an image query and return the most visually similar images from the corpus",
    "Similarity is visual/semantic, not filename or caption based",
    "Search a very large corpus with interactive latency",
    "Rank results so the most relevant appear first",
    "Collapse near-duplicates so results aren't dominated by copies of one image",
    "Constraint: ~5B images indexed, thousands of queries/sec, sub-second search",
  ],
  scale:
    "~5B images in the corpus, ~2k queries/sec, high-dimensional embeddings (hundreds of floats per image), continuous ingestion of new images",
  referenceArchitecture:
    "Two paths share an embedding model. Indexing: every image is run through a feature-extraction model that produces a fixed-length embedding vector capturing visual content; embeddings are inserted into an approximate-nearest-neighbor (ANN) index (e.g. HNSW or IVF-PQ style), sharded across many nodes because 5B high-dimensional vectors don't fit or search on one machine. Raw images and metadata live in object storage; the vector index holds embedding + image id. Query path: the uploaded image is embedded with the same model, the vector is scattered to all index shards which each return their local top candidates, results are gathered and merged, then a re-ranking stage refines order — optionally recomputing exact distances on the candidate set or applying a heavier model for precision on the shortlist. Near-duplicate handling: because the corpus contains many copies and slight variants of the same image, results are deduplicated by collapsing clusters that are within a tight distance threshold (or share a perceptual hash) so the user sees distinct results, not repeats. Capacity: ANN is what makes 5B tractable — exact nearest neighbor over billions of vectors per query is impossible in the budget, so approximate search trades a little recall for orders-of-magnitude speed; quantization (product quantization) shrinks the index memory footprint so shards hold more vectors. New images are embedded and inserted continuously via an ingestion pipeline; index builds/merges happen out of band. Capacity math: 2k qps × scatter to N shards drives per-shard query load, and index memory (vectors × dims × bytes, reduced by quantization) drives shard count. Equally valid: a coarse-to-fine cascade (cheap filter then exact re-rank), a perceptual-hash index for exact-duplicate detection layered alongside the semantic ANN index, and GPU-accelerated batch embedding for ingestion.",
  rubric: [
    {
      key: "embeddings",
      title: "Embedding & representation",
      weight: 25,
      criteria:
        "Images are reduced to a vector representation that captures visual/semantic content, and the same representation is applied to both corpus and query so they're comparable. The candidate reasons about what the embedding must capture (robustness to crop/resize/recolor for near-dupes), and treats embedding extraction as a distinct, batchable pipeline stage rather than hand-waving 'compare the images'.",
    },
    {
      key: "ann-index",
      title: "Similarity search at scale",
      weight: 30,
      criteria:
        "Search over billions of vectors is made tractable by an approximate nearest-neighbor approach rather than brute-force exact search, and the candidate can state why exact search blows the latency budget and what recall/speed trade the approximation makes. The index is partitioned across nodes with a scatter-gather query, and they reason about per-shard load and index memory footprint (including quantization) at the stated scale.",
    },
    {
      key: "ranking-dedup",
      title: "Ranking & near-duplicate collapse",
      weight: 25,
      criteria:
        "Candidates are re-ranked for final relevance (e.g. exact-distance re-rank or a heavier model on the shortlist) rather than returned in raw approximate order, and near-duplicates are explicitly collapsed so results are visually distinct. The candidate distinguishes 'exact duplicate' from 'near duplicate' from 'similar' and picks a coherent thresholding/clustering mechanism for each.",
    },
    {
      key: "ingestion-scale",
      title: "Ingestion & operational scale",
      weight: 20,
      criteria:
        "New images are embedded and made searchable through a continuous ingestion pipeline decoupled from serving, and the design keeps index updates off the query critical path (out-of-band builds/merges). The candidate accounts for storing raw images/metadata separately from the vector index and reasons about throughput of embedding the incoming stream.",
    },
  ],
  seniorAdditions: [
    "Coarse-to-fine cascade: a cheap filter to shortlist, then an expensive exact re-rank only on the shortlist",
    "A separate perceptual-hash path for exact-duplicate detection layered beside the semantic ANN index",
    "Region/object-level search (crop-to-search) rather than whole-image matching",
    "Index versioning and rebuild strategy so a model upgrade re-embeds the corpus without downtime",
    "Abuse/safety filtering so illegal or disallowed imagery is caught in ingestion and never surfaced",
  ],
  followUps: [
    "Why not just compare the query against every image? Put numbers on why that fails at 5B.",
    "Your ANN search returns approximate neighbors. How do you know the top result is actually the best match, and how do you fix it if it isn't?",
    "The corpus has 50 near-identical copies of a viral meme. Trace how the user ends up seeing one result, not fifty.",
    "You upgrade the embedding model. What has to happen to 5 billion already-indexed images, and how do you do it without downtime?",
    "A query image is a tight crop of an object that appears in a corner of many corpus photos. What breaks, and how would you handle region-level matching?",
  ],
};
