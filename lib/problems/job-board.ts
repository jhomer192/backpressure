import type { Problem } from "./types";

export const jobBoard: Problem = {
  id: "job-board",
  title: "Design a job board",
  blurb:
    "Search and rank millions of jobs, match them to seekers, fire timely alerts — and keep spam and scam postings out of all of it.",
  prompt:
    "Design a job board like Indeed or LinkedIn Jobs: employers post openings, job seekers search and filter them, apply, and subscribe to alerts for new matching jobs. The system should return relevant, well-ranked results fast, notify seekers when fresh jobs match their criteria, track applications through the hiring pipeline, and keep low-quality, duplicate, and outright scam postings from polluting the experience. Walk me through search and ranking, how alerts work, and how you keep the marketplace clean.",
  requirements: [
    "Let employers post jobs and let seekers search/filter them by keyword, location, salary, remote, category, etc.",
    "Return relevant results ranked by more than keyword match — freshness, quality, and match to the seeker matter",
    "Send timely alerts/notifications when new jobs match a seeker's saved criteria",
    "Track applications through stages (applied → reviewed → interview → offer/reject) for both seekers and employers",
    "Filter spam, duplicate reposts, and scam/fraudulent postings so they don't reach seekers",
    "The hard part: relevance and trust are entangled — good ranking is worthless if the top result is a scam, and aggressive spam filtering can bury legitimate small employers",
  ],
  scale:
    "Tens of millions of active job postings; hundreds of millions of seekers; millions of searches/day and millions of new/updated postings/day; alert delivery to millions of subscribers with tight freshness expectations",
  referenceArchitecture:
    "Postings are written to a durable primary store (the source of truth for job records and employer accounts) and asynchronously indexed into a full-text search engine (inverted index — e.g. Elasticsearch/Solr-style) that powers query-time retrieval with filters (location, salary band, remote, category, date). Search is two-phase: retrieval narrows tens of millions of postings to a candidate set matching the query and hard filters, then ranking scores that set by a blend of signals — textual relevance (BM25-style), freshness (a stale posting or one already filled should sink), quality (complete descriptions, verified employer, historical engagement), and personalization/match to the seeker (their profile, resume, past applications, skills), often with a learned ranking model on top of the base retrieval. Location is a first-class filter (geo distance / remote), and results must return in well under a second, so the index is sharded and replicated and heavy queries are cached. Alerts are the freshness-sensitive path: a seeker's saved search is a stored query; when new postings arrive they must be matched against potentially millions of saved queries — the efficient shape is to invert the problem (index the saved queries as a percolator/reverse-index and run each new posting against them, rather than re-running every saved search over the corpus), producing per-user match streams that a notification service batches and delivers (email/push) respecting frequency preferences and dedup. Application tracking is a workflow/state machine per application (applied → reviewed → interview → offer/reject) visible to both sides, an ATS-style pipeline — modest data, straightforward relational modeling, with status-change events driving notifications. The trust layer is essential and runs both at ingestion and continuously: new postings pass through spam/fraud detection — heuristics and ML classifiers over content (scam signals: upfront-payment requests, off-platform contact, unrealistic pay, copied boilerplate), employer reputation/verification, rate and volume anomalies (one account flooding thousands of posts), and near-duplicate detection (the same job reposted across locations to game freshness, caught with content fingerprints/similarity like the crawler's dedup). Suspect postings are held for review or shadow-limited rather than hard-deleted, because false positives silently kill legitimate small employers — so a review/appeal path and a precision/recall tradeoff are part of the design, not an afterthought. Capacity: millions of searches/day is a few hundred QPS — comfortable with a sharded index and caching; the harder scaling is the alert fan-out (matching each of millions of new postings against millions of saved queries) and keeping the search index fresh (new jobs searchable within minutes). Equally valid: different retrieval/ranking stacks, embedding/semantic search alongside lexical for better match, a dedicated feature store for the ranking model, batch vs streaming alert matching. Non-negotiable: ranking blends relevance/freshness/quality (not raw keyword match), alerts scale by inverting the query-matching problem, and trust/anti-spam is integral to the pipeline because a well-ranked scam is worse than a missing result.",
  rubric: [
    {
      key: "search-ranking",
      title: "Search & ranking",
      weight: 30,
      criteria:
        "Fast filtered retrieval over tens of millions of postings (an inverted-index/search-engine approach, sharded and cached) followed by ranking that blends more than keyword match — textual relevance, freshness (dead/filled jobs sink), quality, and match to the seeker. A strong answer separates retrieval from ranking, treats location/hard filters correctly, and reasons about ranking signals and possibly a learned model, plus keeping the index fresh (new jobs searchable within minutes). An adequate answer does keyword search with basic filters and a single relevance sort. A weak answer queries the primary database with LIKE and has no ranking beyond text match.",
    },
    {
      key: "spam-trust",
      title: "Spam, duplicate & scam filtering",
      weight: 26,
      criteria:
        "Trust is treated as integral, not a bolt-on: postings pass through fraud/spam detection (content signals, employer reputation/verification, volume anomalies) and near-duplicate/repost detection, with the explicit recognition that a well-ranked scam is worse than a missing result. A strong answer manages the precision/recall tradeoff deliberately — shadow-limiting or holding for review rather than silently killing legitimate small employers, with an appeal/review path — and connects duplicate detection to gaming of freshness. A weak answer bolts on a keyword blocklist, hard-deletes on any signal (false-positive blind), or ignores trust entirely.",
    },
    {
      key: "alerts",
      title: "Alerts & notification fan-out",
      weight: 24,
      criteria:
        "Timely alerts scale by inverting the matching problem — matching each new posting against stored/indexed saved searches (an inverted index over the saved queries themselves) rather than re-running millions of saved queries over the whole corpus — and a notification service that batches, deduplicates, and respects per-user frequency/channel preferences. A strong answer reasons about the freshness expectation (how fast a new job should reach a subscriber), the fan-out cost at millions×millions, and streaming vs batch. A weak answer periodically re-runs every user's search over the full index and has no story for the fan-out cost or notification hygiene.",
    },
    {
      key: "application-tracking",
      title: "Application tracking & data model",
      weight: 20,
      criteria:
        "A coherent application-lifecycle model — a per-application state machine (applied → reviewed → interview → offer/reject) usable by both seeker and employer, with status changes driving events/notifications — over a sensibly modeled store, plus the write/read split between the durable source of truth (jobs, accounts, applications) and the derived search index. A strong answer keeps the index/primary in sync asynchronously and reasons about consistency (a just-posted job vs when it's searchable). A weak answer conflates search and storage or has no real pipeline model for applications.",
    },
  ],
  seniorAdditions: [
    "Semantic/embedding retrieval alongside lexical search so 'RN' matches 'registered nurse' and skills match across phrasing, with a feature store and learned ranking model fed by click/apply/hire feedback",
    "Two-sided marketplace health: balancing seeker relevance against employer outcomes (not just clicks but quality applications and hires), and detecting/penalizing ghost jobs and evergreen reposts",
    "A layered anti-fraud system with human-in-the-loop review queues, reputation scoring that decays, and defenses against coordinated posting rings — plus measuring the false-positive cost on legitimate small employers explicitly",
    "Index freshness and consistency at scale: near-real-time indexing pipeline, handling edits/deletes (a filled job must stop appearing fast), and reconciliation between primary store and search index",
    "Personalization and privacy tension: using resume/behavior for match quality while respecting that job-seeking is sensitive (employer shouldn't see a seeker is looking, PII handling), plus fairness/bias concerns in ranking and matching",
  ],
  followUps: [
    "A single employer posts the same job to 500 cities to dominate the freshest results. How do you detect and neutralize that without hurting a legitimate multi-location role?",
    "Ten million users have saved searches. A million new jobs arrive today. How do you match them without running ten million queries a million times?",
    "Your scam classifier flags a small business's first-ever posting as fraud. It's legitimate. What happens to it, and how does the business get unblocked?",
    "A seeker searches 'nurse' — how do you decide which of 50,000 matching jobs go at the top, and why isn't keyword score enough?",
    "A job gets filled and the employer deletes it. How fast does it stop showing up in search and alerts, and what makes that fast or slow?",
  ],
};
