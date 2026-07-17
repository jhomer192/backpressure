import type { Problem } from "./types";

export const proximityService: Problem = {
  id: "proximity-service",
  title: "Design a proximity service (Yelp nearby)",
  blurb:
    "Hundreds of millions of mostly-static places, an enormous read load, and a radius query that can't scan the world.",
  prompt:
    "Design a proximity service like the 'nearby' feature in Yelp or Google Maps: given a user's location and a radius (or a 'search this area' box), return the businesses near them, ranked. There are hundreds of millions of places worldwide, the business data changes slowly, and read traffic is enormous. Focus on how you index space, serve the reads fast, and rank the results.",
  requirements: [
    "Return businesses within a given radius of a location",
    "Rank results by a blend of distance and quality",
    "Serve very high read QPS at low latency",
    "Support filters like category and 'open now'",
    "Do it over hundreds of millions of places",
  ],
  scale:
    "~200M+ places, very high read QPS (tens to hundreds of thousands of searches/sec), writes rare (business data changes slowly), users distributed globally.",
  referenceArchitecture:
    "Because places are mostly static and reads dominate, this is an indexing + serving problem. Space is partitioned by a geospatial scheme — geohash prefixes, S2/H3 cells, or a quadtree — so a radius query maps to the user's cell plus its neighboring cells; a coarse cell lookup plus a bounded distance filter/sort returns candidates without scanning the world. The index (cell → list of place ids) is precomputed and highly cacheable; because writes are rare, aggressive caching, read replicas, and CDN/edge serving of popular areas carry the QPS, and the whole index can even fit in memory sharded by region. Ranking is a two-phase retrieve-then-rank: pull the candidate set cheaply from the index, then rank by a blend of distance, rating, popularity, and relevance with filters (category, open-now) applied. A durable store holds place details; the geo-index is a derived structure rebuilt/updated out of band when businesses change. Capacity: 200M places is modest to store — the challenge is high read QPS at low latency, so replication + caching + a right-sized cell scheme is the crux (cell too big = too many candidates to rank; too small = too many neighbor cells to gather). Equally valid: variable-precision cells (quadtree/S2 with adaptive level) to keep candidate counts bounded across dense vs. sparse areas instead of a fixed geohash length, or a search engine (Elasticsearch geo-queries) as the serving layer.",
  rubric: [
    {
      key: "geo-index",
      title: "Geospatial index for range queries",
      weight: 30,
      criteria:
        "A radius/area query is answered by a spatial index, not a scan: cells or a tree that map a location to a bounded candidate set, correct gathering of boundary-neighbor cells, and reasoning about cell granularity versus candidate count in dense versus sparse areas (adaptive precision a plus).",
    },
    {
      key: "read-path",
      title: "Read-path serving at scale",
      weight: 25,
      criteria:
        "The huge read QPS is served at low latency by exploiting that the data is read-heavy and slow-changing: caching, replication, and/or precomputation by some mechanism, with the candidate justifying hit rates and how popular areas are absorbed rather than hitting the index cold on every request.",
    },
    {
      key: "ranking",
      title: "Ranking & result quality",
      weight: 25,
      criteria:
        "Results are a retrieve-then-rank: a candidate set from the index is ranked by a blend of distance and quality signals (rating, popularity, relevance) with filters applied, and the candidate separates cheap geo-retrieval from more expensive ranking rather than just sorting by raw distance.",
    },
    {
      key: "freshness",
      title: "Freshness & data model",
      weight: 20,
      criteria:
        "Place data and its spatial index stay coherent as businesses change, by whatever mechanism — a separately-rebuilt derived index, incremental index updates, or a store with a native spatial index — so the candidate is not penalized for keeping the index inline. Reasons about acceptable staleness given rare writes, and separates the slow-changing base data from fast-moving signals (like 'open now' or temporary closures) that can't tolerate the same lag.",
    },
  ],
  seniorAdditions: [
    "Adaptive cell precision so a dense downtown and an empty rural area both return bounded candidate sets",
    "Multi-region edge serving with geo-routing so users hit a nearby replica",
    "Precomputed / cached results for popular queries and popular map tiles",
    "'Open now' handled as a fast secondary filter with correct per-place timezone handling",
    "Separating the slowly-changing base index from real-time signals (busy, temporarily closed)",
  ],
  followUps: [
    "A user in Manhattan and a user in Montana both search a 1km radius — why might one cell size be wrong for both?",
    "A search radius straddles four geohash cells — how do you not miss results near the edges?",
    "Writes are rare but a business changes its hours — how fresh is 'open now', and is that acceptable?",
    "One cell holds 50,000 places — what happens to your ranking latency and how do you fix it?",
    "How do you serve 100k QPS without every query touching your database?",
  ],
};
