import type { Problem } from "./types";

export const twitterSearch: Problem = {
  id: "twitter-search",
  title: "Design Twitter search",
  blurb:
    "Make a tweet searchable seconds after it's posted — against a never-ending write firehose.",
  prompt:
    "Design search for a service like Twitter. Users type a query and get back matching tweets — and they expect very recent tweets to be findable almost immediately after they're posted, not minutes later. Results should be both relevant and fresh, and there's a trending panel showing what topics are spiking right now. The tweet firehose is huge and never stops. Design the indexing pipeline, the index itself, how queries are served, and how trending is computed.",
  requirements: [
    "Index new tweets so they're searchable within seconds of posting (near-real-time)",
    "Serve keyword queries returning relevant and recent matching tweets",
    "Compute trending topics in near-real-time",
    "Rank results by a blend of relevance and recency",
    "Constraint: an enormous continuous write stream while keeping the index fresh and queries fast",
  ],
  scale:
    "hundreds of millions of tweets/day (thousands–tens of thousands/sec, spiky), billions of queries/day, index spanning tens of billions of documents",
  referenceArchitecture:
    "Tweets flow off a durable stream into an indexing pipeline that tokenizes/normalizes each tweet and updates an inverted index (term → posting list of tweet ids). The core choice is how the index is partitioned. Document-partitioned (shard by tweet id; each shard indexes its own tweets) makes writes cheap and local and keeps ingestion fast, at the cost of scatter-gather across all shards per query; term-partitioned (shard by term) makes a query hit few shards but turns each tweet's write into updates across many shards and creates hot-term shards — most large systems pick document-partitioning for exactly this write/freshness reason. Freshness versus throughput is the central tension: a big immutable on-disk index is cheap to serve but slow to update, so run a two-tier index — a small in-memory 'real-time' segment absorbing the last seconds/minutes of tweets (searchable immediately) that's periodically flushed/merged into larger read-optimized segments, so queries union the fresh segment with the historical ones. Queries scatter to shards; each returns top candidates ranked by a blend of relevance (term match/tf-idf-like) and recency (plus engagement/author signals), then results are merged. Trending is a separate streaming job: count term/hashtag frequencies over sliding windows and surface those spiking above their historical baseline (rate of change, not raw count), computed in the stream layer rather than from the index. Capacity: tens of thousands of writes/sec into the real-time tier, tens of billions of docs across doc-partitioned shards fanned out for reads, with caching of hot/celebrity queries shielding the shards. Equally valid: a managed engine (Elasticsearch/Lucene with near-real-time refresh) giving the two-tier segment behavior out of the box, and separating a hot 'recent tweets' index from an archival index to bound real-time search cost.",
  rubric: [
    {
      key: "index-sharding",
      title: "Inverted index & sharding",
      weight: 30,
      criteria:
        "The candidate reasons explicitly about inverted-index partitioning — document- versus term-partitioned — and the trade-off it forces (cheap local writes plus scatter-gather reads versus narrow reads but expensive multi-shard writes and hot terms) rather than assuming one. The choice is justified by this problem's write/freshness pressure, and query scatter-gather/merge is addressed.",
    },
    {
      key: "realtime-freshness",
      title: "Real-time indexing & freshness",
      weight: 30,
      criteria:
        "New tweets become searchable within seconds without waiting on a heavy index rebuild — the design separates a fresh/real-time write tier from read-optimized historical segments and unions them at query time. The candidate names the write-throughput-vs-freshness tension directly and explains how their two-tier (or equivalent) approach resolves it.",
    },
    {
      key: "query-ranking",
      title: "Query & ranking",
      weight: 20,
      criteria:
        "Results blend relevance and recency (not pure text match, not pure reverse-chron), and the candidate reconciles per-shard top-k into a correct global order at the merge — shard-local scores have to be globally comparable, not just concatenated — while shielding hot/popular queries (e.g. caching). The candidate can name signals beyond keyword match and why recency must be weighted for this product.",
    },
    {
      key: "trending",
      title: "Trending detection",
      weight: 20,
      criteria:
        "Trending is computed as a streaming aggregation over time windows detecting terms spiking above their baseline (rate-of-change, not raw volume), separate from the search index. The candidate handles windowing and explains why raw top-counts alone (always-common words) wouldn't work.",
    },
  ],
  seniorAdditions: [
    "A separate hot 'recent tweets' index (last N days) split from a cheaper archival index to bound real-time search cost",
    "Spam/quality filtering and per-viewer blocking/muting applied at query time so results respect who's searching",
    "A segment-merge strategy and its impact on query latency (many small fresh segments versus compaction)",
    "Social/personalization signals (from-people-you-follow) blended into ranking without wrecking latency",
    "Deletes, edits, and protected accounts handled via tombstones and ACL filtering so removed/private tweets don't surface",
  ],
  followUps: [
    "A tweet is posted; someone searches its exact text 3 seconds later. Trace how it's found (or isn't).",
    "Document-partitioned versus term-partitioned: which did you pick, and what specifically does it cost you?",
    "A word appears in nearly every tweet during a major event. What breaks in your index and in trending?",
    "How is 'trending' different from 'most frequent terms', and how do you keep common words out of it?",
    "A deleted or newly-private tweet is still in your index. How do you stop it from showing up in results?",
  ],
};
