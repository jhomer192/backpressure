import type { Problem } from "./types";

export const reddit: Problem = {
  id: "reddit",
  title: "Design Reddit (communities & ranked feeds)",
  blurb:
    "Ranking a firehose of votes across millions of communities, and rendering a deeply nested comment tree fast.",
  prompt:
    "Design the backend for Reddit. Users create and join communities (subreddits), submit posts to them, and vote posts and comments up or down. Comments nest arbitrarily deep as reply-to-reply threads. Each community has a ranked listing (hot / top / new), and every logged-in user has a personalized home feed aggregated from the communities they subscribe to. A handful of huge communities have tens of millions of subscribers and a viral post can take hundreds of thousands of votes and comments in an hour. Walk me through how you'd build it.",
  requirements: [
    "Submit posts to a community; cast/change/remove up and down votes on posts and comments",
    "Comments form arbitrarily deep reply trees; render a post's tree with sensible ordering and pagination of large threads",
    "Per-community ranked listings (hot/top/new) that reflect votes and recency",
    "A personalized home feed aggregated from a user's subscribed communities",
    "Constraint: communities range from a handful of members to 50M+, and a single post can absorb hundreds of thousands of votes/comments within an hour",
  ],
  scale:
    "~100M daily active users, billions of votes/day, tens of millions of communities, top posts taking 100k+ votes & comments per hour, read-heavy (reads ≫ writes)",
  referenceArchitecture:
    "Posts, comments, communities, memberships, and votes live in partitioned durable stores: posts and comments keyed and sharded by community/post id, votes as an append-only stream that is aggregated rather than counted live. Vote counts are NOT computed by counting rows on read — they're maintained as running aggregates updated asynchronously off a vote event stream, with the raw vote kept for dedup/undo (one user's vote on one thing is idempotent). A comment tree is stored so a subtree can be fetched without walking every ancestor — e.g. each comment carries a materialized path or (post_id, parent_id) plus a precomputed sort key — and huge threads are paginated by loading top-ranked subtrees first and lazily expanding the rest, never the whole tree at once. Ranked listings are precomputed: a ranking pipeline consumes vote/comment events and maintains, per community, a sorted listing by a time-decayed score (hot = f(score, age)); 'top' and 'new' are other sort orders over the same data. These listings are cached aggressively because they're read enormously and tolerate seconds of staleness. The home feed is the interesting scale problem: for a normal user, merge the top slices of their subscribed communities' precomputed listings at read time (fan-out on read) — cheap because each community listing is already ranked and cached; pure per-user precomputed feeds don't pay off when a user subscribes to hundreds of communities and reads rarely. Hot posts get hot-key protection: the viral post's counts and top-comment slice are cached and served from memory, and vote writes are absorbed by the async aggregation pipeline so the write spike never hits a single row synchronously. Capacity: billions of votes/day is tens of thousands of writes/sec to an append-only stream (trivial to shard); the load is dominated by reads of listings and comment trees, carried by caching and precomputed rankings. Equally valid: hybrid feed fan-out (precompute for very active users, read-time merge for the long tail), or a CRDT-style counter for vote aggregation.",
  rubric: [
    {
      key: "ranking",
      title: "Vote aggregation & ranking",
      weight: 30,
      criteria:
        "Vote counts and ranked listings are derived from an async aggregation of vote events, not counted from raw rows on the read path; votes are idempotent per (user, item) so change/undo is correct. Ranked listings (hot/top/new) are precomputed and cached with a time-decayed score, and the candidate reasons about staleness being acceptable for rankings. A single viral post's vote spike is absorbed off the critical path rather than hammering one row.",
    },
    {
      key: "comment-tree",
      title: "Nested comment trees",
      weight: 25,
      criteria:
        "Arbitrarily deep comment trees can be stored and rendered without walking the whole tree — a subtree or top-ranked slice can be fetched directly (e.g. via a path/parent key and precomputed sort keys), and enormous threads are paginated / lazily expanded rather than loaded whole. The candidate handles ordering within a level (by score/recency) and the cost of very wide or very deep threads.",
    },
    {
      key: "home-feed",
      title: "Home feed aggregation",
      weight: 25,
      criteria:
        "The personalized home feed is assembled coherently from a user's subscribed communities, and the candidate reasons about fan-out on read vs precompute given that users may subscribe to hundreds of communities and read at very different rates. Reuses the already-ranked, cached per-community listings rather than re-ranking everything per request, and addresses freshness vs cost.",
    },
    {
      key: "scale-storage",
      title: "Storage, partitioning & hot keys",
      weight: 20,
      criteria:
        "Sensible partitioning of posts/comments/votes (e.g. by community/post) with capacity math matching the scale, read-heavy load carried by caching, and explicit handling of hot keys — a single post or community that dwarfs the rest doesn't concentrate on one shard/row without mitigation.",
    },
  ],
  seniorAdditions: [
    "Hybrid feed strategy: precompute feeds for highly active users, read-time merge for the long tail that reads rarely",
    "Vote fuzzing / anti-brigading and dedup so vote manipulation doesn't corrupt rankings",
    "Ranking as a streaming pipeline with time-decay recomputed incrementally rather than batch re-sorting whole communities",
    "Separate hot path for viral posts: pinned in-memory counts and a capped 'best comments' slice recomputed on a cadence",
    "Eventually-consistent counts with reconciliation so undo/spam-removal don't leave counts permanently drifted",
  ],
  followUps: [
    "A post hits the front page and takes 200k votes and 50k comments in an hour — what breaks first and what protects you?",
    "How do you render the top 200 comments of a 100k-comment thread without loading the whole tree?",
    "A user subscribes to 400 communities — how do you build their home feed without 400 queries per refresh?",
    "How do you keep vote counts correct when the same user rapidly toggles their vote up and down?",
    "Ranking must feel fresh but you can't re-sort a 50M-member community per vote — how do you reconcile that?",
  ],
};
