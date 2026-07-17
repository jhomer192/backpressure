import type { Problem } from "./types";

export const cdn: Problem = {
  id: "cdn",
  title: "Design a CDN",
  blurb:
    "Serve the world's static content from close to every user while keeping the origin nearly idle and purges globally consistent.",
  prompt:
    "Design a content delivery network. Customers point their static assets — images, video segments, JS/CSS bundles, API responses — at you, and you serve those assets to end users all over the planet with low latency. You run points of presence in hundreds of cities. When a customer publishes a new version of a file or asks you to purge one, that has to take effect everywhere quickly, and your customers' origin servers should almost never see traffic.",
  requirements: [
    "Serve cacheable assets to users from a nearby location with low latency",
    "Route each user to a healthy, topologically-near point of presence",
    "Support purge/invalidation of an object across the whole network",
    "Shield customer origins so they receive a tiny fraction of total requests",
    "Respect per-object cacheability (TTLs, no-cache, range requests for video)",
  ],
  scale:
    "Trillions of requests/day, hundreds of PoPs across the globe, objects from a few KB to multi-GB video; a single viral object can draw millions of req/s worldwide",
  referenceArchitecture:
    "Users are steered to a nearby PoP by request routing — anycast BGP (one IP, the network routes to the closest PoP) or DNS-based geo/latency steering that hands back a PoP address, with health/load feeding the decision so a failed or overloaded PoP drains away. At a PoP, a fleet of stateless edge cache servers sit behind an L4/L7 balancer; a consistent-hashing ring maps each object key to a specific cache node so the object is stored once per PoP, not once per node. On a miss the edge does not go straight to the customer origin — it asks a smaller tier of regional 'shield'/parent caches, so the many edge PoPs collapse into a few origins-facing nodes. Only a true miss at the shield fetches from origin, and request coalescing (single-flight) means a thundering herd for one cold object becomes one origin fetch. Cache admission (don't cache one-hit long-tail junk), TTL-driven freshness, and revalidation (If-Modified-Since / ETag) drive the hit ratio, which is the whole economic game — at trillions of req/day even a 1% miss-rate delta is enormous origin load. Purge is a control-plane broadcast: a versioned invalidation event fans out through a pub/sub / gossip tree to every PoP; most designs prefer versioned URLs or generation numbers so a 'purge' is really 'start serving vN', bounding propagation and avoiding a global synchronous delete. Capacity: trillions/day ≈ tens of millions of req/s aggregate, so per-PoP throughput, NIC/CPU for TLS termination, and disk vs RAM tiering for hot-vs-warm objects all matter. Equally valid alternatives: anycast vs DNS steering (or both layered), a strict two-tier vs a deeper multi-tier cache hierarchy, and purge-by-broadcast vs purge-by-versioning — a strong candidate names the trade and picks.",
  rubric: [
    {
      key: "request-routing",
      title: "Geo-routing & request steering",
      weight: 20,
      criteria:
        "Users reach a nearby, healthy PoP by some coherent mechanism (e.g. anycast or latency/geo DNS), and the candidate explains how an unhealthy or overloaded PoP is drained and how failover happens. A great answer knows the trade-off between anycast (fast, coarse, reroutes on TCP mid-connection) and DNS steering (finer control, TTL-bound staleness).",
    },
    {
      key: "hierarchy-shielding",
      title: "Cache hierarchy & origin shielding",
      weight: 30,
      criteria:
        "The design keeps customer origins nearly idle: misses at the many edges are aggregated so only a small number of origin-facing fetches remain — via a shielding/parent-cache tier, peering, or equivalent collapsing of the miss stream — rather than each PoP hitting origin directly, and a cold-object stampede becomes essentially one origin fetch via request coalescing/single-flight. A great answer reasons quantitatively about how many origin-facing nodes remain and why that aggregation bounds origin load at the stated scale even when hit ratio dips.",
    },
    {
      key: "invalidation-purge",
      title: "Invalidation & purge",
      weight: 25,
      criteria:
        "There is a concrete, bounded way to make a new version or a purge take effect network-wide, and the candidate is explicit about the consistency model — how stale a just-purged object can be and for how long. A great answer prefers versioned/generation-keyed content so purge is a cheap 'serve the new version' rather than a fragile global synchronous delete, and reasons about propagation time across hundreds of PoPs.",
    },
    {
      key: "hit-ratio",
      title: "Hit ratio & object management",
      weight: 25,
      criteria:
        "The candidate treats cache hit ratio as the primary lever and manages it deliberately: TTL/revalidation for freshness, admission/eviction policy that separates hot objects from one-hit long-tail, per-object cacheability rules, and handling of large/range objects (video segments) vs small assets. A great answer connects a small hit-ratio change to a large swing in origin traffic at this scale.",
    },
  ],
  seniorAdditions: [
    "Tiered storage inside a PoP (RAM for hot, SSD for warm, evict to nothing for cold) and why the working set drives the split",
    "TLS termination and connection-reuse cost at the edge, plus keeping certs for millions of customer domains",
    "Cache-key normalization (query params, Vary headers, compression variants) to avoid fragmenting the cache and tanking hit ratio",
    "Protecting the network as a shared substrate: per-customer isolation so one customer's purge storm or cache-busting traffic can't evict everyone else",
    "Serving stale-while-revalidate / stale-if-error so an origin outage doesn't turn into an edge outage",
  ],
  followUps: [
    "A single object goes viral to millions of req/s globally — walk me through exactly what each cache tier does and where the one origin fetch happens.",
    "A customer purges a file but users still report the old version 10 minutes later. What are the possible causes in your design and how do you bound it?",
    "Your hit ratio drops from 96% to 92% overnight. Quantify what that does to origin traffic and name what could have caused it.",
    "An entire PoP goes dark. What do users near it experience in the seconds after, and how does traffic redistribute under anycast vs DNS steering?",
    "How do you cache responses that vary by user (cookies, auth, language) without either serving the wrong content or destroying your hit ratio?",
  ],
};
