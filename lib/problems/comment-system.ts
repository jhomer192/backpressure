import type { Problem } from "./types";

export const commentSystem: Problem = {
  id: "comment-system",
  title: "Design a comment system",
  blurb:
    "Paginate an arbitrarily deep comment tree and rank it — while a viral post hammers one partition.",
  prompt:
    "Design the backend for a comment system on a large news/social site. Under any article or post, users leave comments, and comments can be replies to other comments — nested arbitrarily deep, forming threads. We show the highest-ranked comments first, users can expand deep reply chains, and a hot post can have hundreds of thousands of comments. The system is overwhelmingly read-heavy, but when a post goes viral the write rate spikes hard on that one post. Design the storage, the read path, and how you paginate these trees.",
  requirements: [
    "Post comments and replies nested to arbitrary depth (threaded)",
    "Rank comments within a thread (by score, recency, or a blend) and show the top ones first",
    "Paginate: load a page of top-level comments and progressively load deep/wide reply subtrees",
    "Read-heavy serving with correct, low-latency reads",
    "Constraint: a viral post concentrates a burst of writes and enormous read traffic on a single post's comment tree",
  ],
  scale:
    "millions of posts; a hot post reaching ~500k comments; heavily read-skewed; viral write bursts of thousands/sec onto one post",
  referenceArchitecture:
    "Model the tree so reads are cheap: store each comment as a row with (post_id, comment_id, parent_id) plus a denormalized ordering key — a materialized path or (root_id, path) — so an entire subtree is a range scan instead of N recursive queries. Partition primarily by post_id so one post's comments are colocated and each post scales independently; within a post, ranking is maintained by a sort key. Ranking within a thread is precomputed/periodically recomputed: store a score per comment (from votes, recency, etc.) and page by (parent_id, score desc) so 'top comments' and 'top replies under X' are index range reads, not sorts over the whole tree. Pagination is per-subtree and lazy: fetch the top N roots, show a few top replies each with a 'load more' cursor that range-scans deeper on demand — never materialize a 500k-node tree at once. The read path is cached hard: rendered top-of-thread pages and hot subtrees live in a cache (e.g. Redis/edge) keyed by (post, page, sort) and refreshed on write or TTL, absorbing the viral read storm. Viral writes concentrate on one partition, so protect it: buffer/queue incoming comments and vote updates, recompute scores asynchronously (eventual ranking is fine), and coalesce hot-counter updates rather than doing a synchronous write-plus-resort per comment. Capacity: 500k comments under one post make the single-post partition the bottleneck — no single request may read or re-sort the whole tree. Equally valid: an adjacency list with a closure table for subtree queries, a nested-set model (great reads, painful writes — poor fit for write bursts), or a document store nesting shallow replies inline; ranking via an offline scorer versus an approximate real-time score.",
  rubric: [
    {
      key: "tree-model",
      title: "Tree data model",
      weight: 30,
      criteria:
        "The nesting is stored so that reading a thread or any subtree is a bounded range read, not N recursive round-trips or a whole-tree traversal (e.g. materialized path, closure table, ordered keys). The candidate reasons about the read/write trade-off of their encoding and why arbitrary depth doesn't break it.",
    },
    {
      key: "pagination",
      title: "Pagination of deep trees",
      weight: 25,
      criteria:
        "Deep and wide trees are retrieved incrementally — a top-level page plus lazy 'load-more' into subtrees via cursors — so no request ever materializes a 500k-node tree. The candidate handles paging within a subtree, not just at the root, and keeps pagination stable under concurrent inserts.",
    },
    {
      key: "read-write-burst",
      title: "Read scaling & write bursts",
      weight: 25,
      criteria:
        "Read scaling relies on caching the hot, heavily-skewed threads, and the viral write burst on one post is absorbed without collapsing (async score updates, buffering/coalescing hot counters, partition-aware). The candidate identifies the single-post partition as the hotspot and protects it specifically.",
    },
    {
      key: "ranking",
      title: "In-thread ranking",
      weight: 20,
      criteria:
        "Ranking within a thread is served from precomputed/maintained scores so 'top comments' is an indexed read rather than a sort over the tree, and re-ranking runs off the write path — a single vote does not trigger a synchronous re-sort of the page. The candidate accepts eventual/approximate ranking, justifies the scoring inputs (votes, recency, author/engagement signals), and recognizes that scores shifting under a mid-page reader is a stability problem to address, not ignore.",
    },
  ],
  seniorAdditions: [
    "Stable pagination under concurrent inserts via cursors on immutable keys so new comments don't shift or duplicate pages",
    "Hotspot mitigation for a single viral post: sub-partitioning or a dedicated cache/serving path for that post",
    "Approximate vote counts with async reconciliation instead of synchronous counter contention",
    "Collapsing/summarizing very deep chains ('continue this thread') plus depth caps for UX and storage",
    "Moderation/deletes on a node with children handled via tombstones so the surviving subtree stays reachable",
  ],
  followUps: [
    "A comment 40 levels deep gets a reply. What exactly do you write, and what does rendering that subtree cost?",
    "A post hits the front page: 5k comments/sec and millions of readers. What's your first bottleneck?",
    "The sort switches from 'top' to 'newest' while a user is paging. How do you keep pagination stable and correct?",
    "A top-level comment with 10k replies is deleted. What happens to its subtree and the counts?",
    "Where do vote counts live, and how do you avoid write contention when one comment gets 50k votes in a minute?",
  ],
};
