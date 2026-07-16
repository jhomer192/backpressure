import type { Problem } from "./types";

export const urlShortener: Problem = {
  id: "url-shortener",
  title: "Design a URL shortener",
  blurb: "Read-heavy redirects, collision-safe codes, and a cache that carries the load.",
  prompt:
    "Design a service like TinyURL: it takes a long URL and returns a short alias, and redirects anyone who visits the short link to the original URL.",
  requirements: [
    "Generate a unique short code for each long URL",
    "Redirect short → long with very low latency",
    "Short codes should be hard to guess",
    "Track click counts per short URL (nice to have)",
  ],
  scale: "~100M new URLs/month, read-heavy (~100:1 reads:writes)",
  referenceArchitecture:
    "Clients hit an API/redirect service behind a load balancer. Writes generate a short code (base62 of a unique ID from a counter/ID-allocation service, or a hash with collision handling) and persist code→URL in a durable store (a key-value or relational DB, partitioned by code). Reads are the hot path: the redirect service looks up code→URL, fronted by a cache (e.g. Redis) with high hit rate given the 100:1 read skew, and static/edge caching or a CDN can absorb popular links. Click tracking is done asynchronously — fire an event to a queue/stream and aggregate out of band so it never slows the redirect. Capacity: 100M writes/month is ~40 writes/sec (trivial); reads ~4k/sec sustained, spikier at peak — the cache and horizontal read scaling carry it.",
  rubric: [
    {
      key: "code-generation",
      title: "Short-code generation",
      weight: 25,
      criteria:
        "A concrete, collision-safe scheme: base62 over a unique counter/ID-allocation approach, or hashing with explicit collision handling. Codes are non-sequential / hard to guess. Candidate reasons about key length vs. keyspace.",
    },
    {
      key: "read-path",
      title: "Read path & latency",
      weight: 25,
      criteria:
        "Redirect is the hot path and is treated as such: caching layer for code→URL, awareness of the 100:1 read skew, and how a high cache hit rate keeps p99 low. Bonus for CDN/edge for popular links.",
    },
    {
      key: "storage-scaling",
      title: "Storage & scaling",
      weight: 25,
      criteria:
        "A sensible datastore choice (KV or relational) with partitioning/sharding by code, capacity math that matches the given scale, and horizontal scaling of stateless read servers behind a load balancer.",
    },
    {
      key: "tradeoffs",
      title: "Trade-offs & extras",
      weight: 25,
      criteria:
        "Handles the softer requirements coherently: async click tracking (queue/stream, not inline), custom aliases / expiry where relevant, and articulates trade-offs (consistency, cache invalidation, hot keys) rather than hand-waving.",
    },
  ],
  seniorAdditions: [
    "Async click analytics through a queue/stream so the redirect path never blocks on a write",
    "A pre-generated key pool or ID-allocation service to remove code-generation from the write critical path",
    "Cache stampede / hot-key protection for viral links (request coalescing, TTL jitter)",
    "Rate limiting and abuse handling (malicious/phishing URLs, scanners)",
  ],
  followUps: [
    "What happens when two writes race to generate the same code?",
    "How do you keep the cache and DB consistent when a URL is deleted or expires?",
    "A single link goes viral — 100k req/s to one code. What breaks and what saves you?",
    "How would you support custom vanity aliases without hurting the generation scheme?",
  ],
};
