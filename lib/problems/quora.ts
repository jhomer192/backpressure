import type { Problem } from "./types";

export const quora: Problem = {
  id: "quora",
  title: "Design Quora (Q&A with reputation)",
  blurb:
    "Ranking many answers to one question, a reputation system that resists gaming, and search over the whole corpus.",
  prompt:
    "Design the backend for a Q&A platform like Quora. Users ask questions, and other users write answers; a question can accumulate dozens of answers and the best ones should rise to the top. Users upvote answers and follow topics and people, which earns answer authors reputation/karma. Each user has a personalized feed of questions and answers drawn from the topics and people they follow, there's full-text search over all questions and answers, and every topic has its own feed. Walk me through how you'd build it: answer ranking, the reputation system, search, and the feeds.",
  requirements: [
    "Ask questions and post answers; a single question can have many answers that must be ranked best-first",
    "Upvote/downvote answers; authors accrue reputation/karma from engagement on their content",
    "Full-text search over all questions and answers",
    "Personalized home feed from followed topics/people, plus per-topic feeds",
    "Constraint: answer ranking and reputation must resist gaming and stay meaningful as content and votes scale",
  ],
  scale:
    "~300M monthly users, hundreds of millions of questions and answers, read-heavy, popular questions with hundreds of answers and millions of views, votes in the millions/day",
  referenceArchitecture:
    "Questions, answers, votes, follows, and user profiles live in partitioned durable stores: answers keyed and sharded by question id, votes as an append-only stream aggregated asynchronously (like a comment/vote system — never counted live on read). Answer ranking is the core: for a given question, order its answers by a quality score that blends vote signal (upvotes minus downvotes, time-decayed), author reputation, engagement (views/expands/dwell), and freshness — computed by a pipeline consuming vote/engagement events and cached per question, since a question is read far more than its answers change. Reputation/karma is derived, not a raw counter the user controls: it's aggregated from the votes and engagement an author's content earns, updated asynchronously off the same event stream, and deliberately damped against gaming (e.g. diminishing returns, weighting votes by voter trust, dedup so vote rings don't compound). Search is a decoupled subsystem: questions and answers stream into an inverted-index cluster partitioned by shard/topic, updated asynchronously; queries rank by text relevance blended with the same quality/reputation signals, and indexing lag is acceptable. Feeds: a user follows topics and people, so the home feed merges recent high-quality content from followed topics (each topic maintains a precomputed ranked feed, cached) and from followed authors — fan-out on read over precomputed topic feeds is cheap because a user follows a bounded set of topics; per-topic feeds are shared across all followers so they're precomputed once and reused. Views and engagement stream to analytics off the critical path, feeding both ranking and reputation. Capacity: read-heavy, dominated by rendering ranked answers, feeds, and search results — all carried by caching and precomputed rankings; write volume (new answers, votes) is modest and shardable. Equally valid: hybrid feed precompute for very active users, and reputation weighting schemes ranging from simple time-decay to trust-propagation.",
  rubric: [
    {
      key: "answer-ranking",
      title: "Answer ranking",
      weight: 30,
      criteria:
        "Multiple answers to one question are ordered by a composite quality score (vote signal with time-decay, engagement, author standing, freshness) derived asynchronously from an event stream and cached per question rather than recomputed per read. The candidate reasons about why votes alone are insufficient and how ranking stays stable yet responsive as votes accrue on a popular question.",
    },
    {
      key: "reputation",
      title: "Reputation & anti-gaming",
      weight: 25,
      criteria:
        "Reputation/karma is a derived aggregate of the engagement an author's content earns — updated off the vote/engagement stream, not a directly-writable counter — and is explicitly hardened against manipulation (dedup, diminishing returns, voter-trust weighting, vote-ring resistance). The candidate treats gaming resistance as a first-class requirement, not a bolt-on.",
    },
    {
      key: "search",
      title: "Search over the corpus",
      weight: 20,
      criteria:
        "Full-text search is a decoupled subsystem fed asynchronously with a partitioned inverted index, and results blend text relevance with quality/reputation signals rather than pure keyword match. The candidate accepts indexing lag while keeping writes fast, and reasons about partitioning the index at hundreds-of-millions-of-documents scale.",
    },
    {
      key: "feeds",
      title: "Topic & personalized feeds",
      weight: 25,
      criteria:
        "Per-topic feeds are precomputed once and shared across followers, and the personalized home feed is assembled by merging a user's bounded set of followed topics/people over those precomputed, cached feeds rather than re-ranking the whole corpus per request. The candidate reasons about freshness vs cost and fan-out on read vs precompute given follow-set sizes.",
    },
  ],
  seniorAdditions: [
    "Voter-trust / trust-propagation weighting so votes from established users count more and vote rings gain little",
    "Ranking as a streaming pipeline with incremental time-decay rather than batch re-sorting whole questions",
    "Deduplication and question-merging so the same question isn't fragmented across many near-duplicates, with search-assisted routing",
    "Reputation with diminishing returns and topic-scoped expertise so karma reflects domain credibility, not raw volume",
    "Hybrid feed precompute for highly active users and read-time merge for the long tail",
  ],
  followUps: [
    "A popular question has 300 answers — how do you decide the order, and how does a great new answer break in?",
    "How do you stop a coordinated group of accounts from upvoting each other into high reputation?",
    "Search must reflect a brand-new answer 'soon' but writes must stay fast — how do you reconcile that?",
    "A user follows 200 topics and 500 people — how do you build their home feed without touching the whole corpus?",
    "Two nearly-identical questions get asked separately, splitting the answers — how do you handle that?",
  ],
};
