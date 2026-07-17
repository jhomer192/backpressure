import type { Problem } from "./types";

export const searchEngine: Problem = {
  id: "search-engine",
  title: "Design a web search engine",
  blurb:
    "Answering a query against tens of billions of documents in a fraction of a second — the whole game is how you shard the inverted index and gather the results.",
  prompt:
    "Design the indexing and serving side of a web search engine. Assume the pages are already crawled and handed to you as a firehose of documents. From those, build an index that lets a user type a few words and get back the most relevant pages, ranked, in a couple hundred milliseconds — across tens of billions of documents and a very high query rate. Focus on how you build and shard the index, how a query fans out and comes back, and how you rank results; don't design the crawler.",
  requirements: [
    "Build an inverted index (term → the documents containing it) from the crawled corpus",
    "Serve queries at low latency: given query terms, find and return the top-K most relevant documents",
    "Rank results by relevance, not just term presence",
    "Scale the index across many machines — it does not fit on one — and keep query latency bounded as it grows",
    "Keep the index reasonably fresh as new/updated documents arrive",
  ],
  scale:
    "Tens of billions of documents, an index far too large for any single machine, very high query QPS, and a per-query latency target in the low hundreds of milliseconds",
  referenceArchitecture:
    "The index is an inverted index — each term maps to a posting list of the documents containing it (with positions and per-doc signals for ranking). At tens of billions of docs it must be sharded, and the pivotal decision is HOW. Document partitioning (each shard holds the full index for a slice of documents) is the standard choice: a query is scatter-gathered to every shard, each finds its local top-K, and a coordinator merges them — this keeps posting lists local, balances load, and isolates failures, at the cost of fanning every query to all shards. The alternative, term partitioning (each shard owns whole terms' posting lists), sends a query only to the shards holding its terms but creates huge hot lists, load imbalance, and expensive cross-shard intersection for multi-term queries — usually the wrong default. Each shard is replicated for QPS and availability, so the leaf count is (shards × replicas) and the coordinator hits one replica per shard. Serving is typically a tree: a root fans out to leaves, leaves return candidates, root merges to global top-K. Ranking is two-phase to stay in budget: a cheap retrieval/first-pass scoring (e.g. term-based scoring like BM25 over the posting lists) narrows to a candidate set, then an expensive re-ranker with richer signals (query-independent quality like link-based authority, freshness, plus query-dependent features) orders the final few — you never run the heavy model over millions of matches. Latency is dominated by fan-out tail: p99 of the whole query is the slowest leaf, so hedged/backup requests, keeping posting lists in memory, early termination on ordered lists, and caching hot queries all matter. Freshness is handled by a separate real-time/incremental index for recent docs merged with the large batch-built base index (posting lists are expensive to mutate in place). Capacity: total postings across tens of billions of docs is enormous, so posting-list compression and memory residency drive the machine count. Equally valid: WAND/block-max early termination, tiered indexes (a small high-quality tier served first), or a learning-to-rank second phase — the non-negotiables are inverted index, a defensible sharding cut, scatter-gather with tail-latency control, and multi-phase ranking.",
  rubric: [
    {
      key: "index-sharding",
      title: "Index structure & sharding strategy",
      weight: 30,
      criteria:
        "Builds a term→document inverted index and chooses the sharding cut deliberately — partitioning by document (each shard holds a full index over a slice of the corpus) versus by term (each shard owns whole terms' posting lists) — with a real argument grounded in posting-list locality, load balance, hot-term skew, and the cost of intersecting several terms' lists. A great answer explains why document-partitioning is the usual default (every query fans to all shards, but load stays even and posting lists stay local) and names the regime where term-partitioning could win despite its hot-list imbalance and cross-shard intersection cost. An adequate answer says 'shard the index' without reasoning about how the cut changes query fan-out, balance, and multi-term cost.",
    },
    {
      key: "query-serving",
      title: "Query serving & tail latency",
      weight: 25,
      criteria:
        "A query scatter-gathers across shards — each returns its local top-K and a coordinator merges them to a global top-K — and the candidate recognizes that with wide fan-out the end-to-end latency is set by the slowest shard, so p99 is a tail-latency problem, not an average. A strong answer attacks the tail concretely: replicating shards and issuing hedged/backup requests, per-leaf deadlines, keeping posting lists in memory, caching the hot head of the query distribution, and early termination over ordered lists. Distinguished from an answer that reasons about average latency and assumes every shard answers on time.",
    },
    {
      key: "ranking",
      title: "Ranking & relevance",
      weight: 25,
      criteria:
        "Ranking is multi-phase by cost: a cheap high-recall first pass over the posting lists narrows a match set that can be millions of documents down to a bounded candidate pool, then a heavier re-ranker orders only the survivors — so the expensive scoring never touches the full match set. The candidate combines query-dependent relevance with query-independent signals (document quality/authority, freshness) and treats 'contains the query terms' as merely the retrieval floor, not the ranking. A great answer can say roughly how many documents each phase touches and why that split is what keeps ranking inside the latency budget.",
    },
    {
      key: "freshness-scale",
      title: "Freshness & storage scale",
      weight: 20,
      criteria:
        "New and updated documents become searchable without rebuilding the whole index — a small incremental/real-time index over recent docs is queried alongside the large batch-built base and merged in — because mutating a giant, largely immutable index in place is impractical. The design confronts the storage scale head-on: total postings across tens of billions of docs drive machine count, so posting-list compression and memory residency are what make in-budget serving possible. Distinguished from treating re-indexing and in-place updates of the base index as free.",
    },
  ],
  seniorAdditions: [
    "Tiered indexing: a small high-quality tier answers most queries fast, with deeper tiers consulted only when needed",
    "WAND / block-max early termination so multi-term queries stop scanning posting lists once the top-K can't change",
    "Hedged/backup requests and per-leaf timeouts so one slow shard doesn't set the whole query's p99",
    "A learning-to-rank second phase with online signals (click/dwell feedback) feeding relevance, plus query-result caching for the heavy head of the query distribution",
    "Posting-list compression schemes and skip pointers to keep the index memory-resident and intersections cheap at tens of billions of docs",
  ],
  followUps: [
    "You have 1,000 shards and a query fans out to all of them. 999 answer in 20ms and one takes 300ms. What's your query latency, and how do you fix it?",
    "Walk me through why you'd shard by document rather than by term — and when term partitioning would actually win.",
    "A query for 'the cat' matches 4 billion documents. How do you return the best 10 without scoring all 4 billion?",
    "A news story breaks and a page is published 30 seconds ago. How does it show up in results without you rebuilding a tens-of-billions-document index?",
    "Your relevance is 'pages containing all the query words.' Why is that not good enough, and what signals would you add first?",
  ],
};
