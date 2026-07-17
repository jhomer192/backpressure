import type { Problem } from "./types";

export const newsFeed: Problem = {
  id: "news-feed",
  title: "Design a social news feed",
  blurb: "The fan-out question: precompute every follower's timeline, or build it on read?",
  prompt:
    "Design the home timeline for a social network: users follow other users, and when they open the app they see a feed of recent posts from everyone they follow, newest first.",
  requirements: [
    "Feed loads fast — this is the first screen of the app",
    "New posts from followed accounts appear within seconds",
    "Support users who follow thousands of accounts",
    "Support celebrity accounts with tens of millions of followers",
  ],
  scale: "~300M daily active users, ~500M posts/day, feed reads ~100x more frequent than posts",
  referenceArchitecture:
    "The central decision is fan-out. Fan-out on write (push): when a user posts, append the post id into a precomputed timeline list (e.g. Redis) for each follower. Reads are then trivially fast — read one list — but a celebrity post triggers tens of millions of writes, and inactive followers' timelines are wasted work. Fan-out on read (pull): store posts per author; at read time, fetch the recent posts of everyone you follow and merge them. Writes are cheap, but a user following thousands of accounts makes reads expensive (a scatter-gather + k-way merge on the hot path). The strong answer is the hybrid actually used in production: fan-out on write for normal accounts, and for celebrities skip the fan-out entirely — pull their recent posts at read time and merge them into the precomputed timeline. Supporting pieces: a post service writing to a durable store partitioned by post/author id, a follower/graph service, a queue or stream driving the async fan-out workers (the post request returns as soon as the post is durable, fan-out happens off the critical path), a timeline cache holding post ids (hydrate post content separately so timelines stay small), and pagination by cursor rather than offset. Feed ranking, if raised, sits after retrieval. Equally valid: pure pull with aggressive per-author and merged-timeline caching if write amplification is the dominant worry; a durable per-user timeline store instead of an in-memory cache when timelines must survive a cache restart; and ranking done either at write time (materialized) or read time (scored on retrieval) — the property that matters is that neither the celebrity write storm nor the thousand-follow read fan-out lands on the hot path unbounded.",
  rubric: [
    {
      key: "fanout-tradeoff",
      title: "Fan-out trade-off",
      weight: 35,
      criteria:
        "Identifies push (fan-out on write) vs pull (fan-out on read) as the core decision and explains the cost of each in terms of this workload's 100:1 read skew. Does not just pick one — articulates what it buys and what it breaks. The strongest answers land on a hybrid and can say precisely which accounts get which path.",
    },
    {
      key: "celebrity-problem",
      title: "Celebrity / hot-account handling",
      weight: 25,
      criteria:
        "Confronts the tens-of-millions-of-followers case explicitly rather than letting the general design absorb it. A concrete mitigation: exempt high-follower accounts from fan-out and merge their posts at read time, or throttle/prioritize the fan-out. Recognizes that naive push makes a single celebrity post a write storm.",
    },
    {
      key: "async-write-path",
      title: "Async write path",
      weight: 20,
      criteria:
        "The post request does not block on fan-out — it returns once the post is durable and hands fan-out to a queue/stream and workers. Reasons about fan-out lag against the 'within seconds' requirement, and about retries/idempotency if a fan-out worker dies mid-way.",
    },
    {
      key: "storage-serving",
      title: "Storage & serving",
      weight: 20,
      criteria:
        "Coherent data model: precomputed timelines hold post ids/references (not full post bodies), with content hydrated separately from a store partitioned sensibly, so a 1KB post isn't copied into millions of timelines. The follower graph is queryable in both directions (followers-of, for fan-out; following, for pull). Timelines are bounded to the most recent N rather than growing unboundedly, pagination is cursor-based (not offset), and capacity reasoning matches the stated scale rather than a generic 'we'll shard it.'",
    },
  ],
  seniorAdditions: [
    "Hybrid fan-out with an explicit follower-count threshold that flips an account to pull-at-read",
    "Only fan out to active users; rebuild the timeline lazily for someone returning after months of inactivity",
    "Store post ids in the timeline and hydrate content separately, so a 1KB post isn't copied 10M times",
    "Idempotent fan-out workers with retries, so a crashed worker doesn't double-post or drop followers",
    "Bounded timeline length (keep the most recent N) instead of unbounded per-user lists",
  ],
  followUps: [
    "An account with 50M followers posts. Walk me through every write that happens.",
    "A user follows 5,000 accounts and hasn't opened the app in a year. What does their first load do?",
    "Your fan-out worker crashes halfway through a celebrity's follower list. What's the state, and how do you recover?",
    "Where exactly would ranking fit, and does it change your retrieval design?",
  ],
};
