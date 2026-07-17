import type { Problem } from "./types";

export const webCrawler: Problem = {
  id: "web-crawler",
  title: "Design a web crawler",
  blurb:
    "Fetch billions of pages fast without hammering any one site, re-crawling what's stale, or drowning in duplicates.",
  prompt:
    "Design a web crawler — the system that feeds a search engine. It starts from a set of seed URLs, downloads pages, extracts the links on them, and follows those to discover more of the web, over and over, aiming to cover billions of pages. It has to keep its picture of the web reasonably fresh over time, and it has to be a good citizen — never overloading any single website. Walk me through the architecture and, in particular, how you decide what to fetch next.",
  requirements: [
    "Fetch pages, extract their outbound links, and enqueue newly discovered URLs to crawl",
    "Be polite: respect robots.txt and never overwhelm any single domain, regardless of how many of its URLs you've discovered",
    "Avoid redundant work: don't re-fetch the same URL endlessly, and detect near-duplicate page content",
    "Keep content fresh: re-crawl pages on a cadence that reflects how often they actually change",
    "The hard part: at billions of pages the URL frontier itself is a massive distributed data-structure problem, and politeness constraints fight directly against raw throughput",
  ],
  scale:
    "Billions of pages total; sustained fetch rate in the tens of thousands of pages/second; a single popular domain may account for millions of URLs; the frontier of known-but-uncrawled URLs is itself in the billions",
  referenceArchitecture:
    "Fetcher workers pull URLs from a URL frontier, download pages (respecting a cached, periodically-refreshed robots.txt per host), parse out links, normalize/canonicalize them, drop ones already seen, and feed the rest back into the frontier. The frontier is the heart of the design and does two jobs at once: prioritization (crawl important/fresh pages sooner — by PageRank-like importance, discovery depth, or change rate) and politeness (bound the request rate to any single host regardless of how many of its URLs are queued). A classic structure separates these into front queues (by priority) feeding back queues (one per host, each drained by a single worker with an enforced per-host delay), so a domain with millions of URLs still gets fetched at a courteous pace while overall throughput stays high across many hosts. Dedup happens at two levels: URL-level (a seen-URL set — billions of entries, so a memory-efficient membership structure like a Bloom filter backed by a sharded key-value store, keyed on the canonical URL) and content-level (near-duplicate detection over the page body via a similarity fingerprint such as SimHash/MinHash, since the same content appears under many URLs, with session IDs and tracking params). Fetched content goes to durable storage (a blob/object store) for downstream indexing. The whole thing is sharded — typically partition the frontier and seen-set by domain hash so all of a host's URLs and its politeness state live on one shard, which also localizes robots/rate-limit state. Freshness is a re-crawl scheduler that estimates each page's change frequency and re-enqueues accordingly (a news homepage hourly, an archived page monthly), balancing freshness against wasted refetches. Capacity: tens of thousands of pages/sec means the frontier and seen-set must sustain that in enqueue/dedup ops, and DNS resolution and connection reuse become real bottlenecks, so DNS caching and per-host connection pools matter. Equally valid: BFS-by-priority vs an explicit priority queue on importance score; Bloom filter vs a sharded exact set for seen-URLs (false-positive tradeoff); a dedicated DNS-resolver tier; adaptive per-host rate from observed latency/error codes. What's non-negotiable is that politeness is structural, not best-effort, and that dedup covers both URLs and content.",
  rubric: [
    {
      key: "frontier-politeness",
      title: "URL frontier: prioritization & politeness",
      weight: 30,
      criteria:
        "The frontier is treated as the core problem, doing two things at once: deciding what to fetch next by some importance/freshness priority, and structurally guaranteeing a bounded request rate per host even when one domain contributes millions of URLs. A great answer shows how politeness is enforced by construction (per-host serialization/rate rather than hope), respects robots.txt, and explains why that constraint fights throughput and how the design reconciles them across many hosts. An adequate answer has 'a queue' and mentions politeness as an afterthought without a mechanism that actually bounds per-domain load.",
    },
    {
      key: "dedup",
      title: "Deduplication: URLs and content",
      weight: 25,
      criteria:
        "Handles both axes of redundancy: a scalable seen-URL membership check over billions of entries (with awareness of the memory tradeoff, e.g. a probabilistic structure and its false-positive cost), and near-duplicate content detection so the same page reached via different URLs isn't reprocessed. Includes URL canonicalization (stripping tracking/session params, normalizing) as the first line of defense. Distinguished by naming a content-similarity approach and reasoning about the false-positive/negative consequences, not just exact-hash matching.",
    },
    {
      key: "scale-distribution",
      title: "Scale, sharding & throughput",
      weight: 25,
      criteria:
        "Capacity math connects the target fetch rate and total page count to a partitioned, horizontally-scaled architecture, with a sharding key (typically by host/domain) that co-locates a site's URLs, dedup state, and politeness state so per-host coordination stays local. Identifies the non-obvious bottlenecks at this scale — DNS resolution, connection reuse, frontier/seen-set throughput, storage write volume — rather than assuming fetching is the only cost. Separates someone who's sized the system from someone who's only drawn boxes.",
    },
    {
      key: "freshness",
      title: "Freshness & re-crawl policy",
      weight: 20,
      criteria:
        "Re-crawling is driven by how often a page actually changes rather than a single global interval, so high-churn pages are refreshed often and stable ones rarely — trading freshness against wasted fetches and finite politeness budget. A strong answer estimates change rate from observed history (and uses conditional-GET / last-modified / ETag signals to avoid re-downloading unchanged bytes), acknowledges that many servers report unreliable or missing last-modified so change detection may fall back to comparing a content fingerprint, and reasons about how re-crawl competes with new-URL discovery for the same limited per-host request budget.",
    },
  ],
  seniorAdditions: [
    "Adaptive per-host rate control that reacts to observed latency, 429/5xx responses, and crawl-delay directives rather than a fixed delay",
    "A dedicated DNS-resolution tier with heavy caching, plus connection pooling/keep-alive, because at tens of thousands of pages/sec DNS and TCP setup dominate",
    "Trap and abuse defense: detecting infinite calendar/spider traps, bounding crawl depth per site, and budgeting crawl by domain importance so link farms don't consume the frontier",
    "Priority tuned by an importance signal (PageRank-like) so limited capacity covers the valuable web first, and geo-distributed fetchers close to target regions",
    "Handling of dynamic/JS-rendered pages, sitemaps for discovery, and a clear contract with the downstream indexing pipeline (dedup handoff, content storage format)",
  ],
  followUps: [
    "One domain has 50 million URLs in your frontier. How do you crawl it thoroughly without getting your IP banned?",
    "Your seen-URL set doesn't fit in memory. What do you use, and what does that choice get wrong sometimes?",
    "The same article is reachable at a thousand URLs with different tracking parameters. How do you avoid indexing it a thousand times?",
    "How do you decide a page is worth re-crawling, and how often, without wasting budget on pages that never change?",
    "What's your actual bottleneck at 30,000 pages/second — and it's probably not the HTTP fetch. What is it?",
  ],
};
