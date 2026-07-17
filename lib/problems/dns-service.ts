import type { Problem } from "./types";

export const dnsService: Problem = {
  id: "dns-service",
  title: "Design a DNS service",
  blurb:
    "Resolve names to addresses at internet scale — authoritative + recursive, TTL-driven caching, geo routing, and flood resilience.",
  prompt:
    "Design a DNS service: the system that turns a hostname like example.com into an IP address. Scope both sides — the authoritative service that owns the answers for domains hosted on it, and the recursive resolution path that answers user queries by walking the DNS hierarchy and caching along the way. It has to answer enormous query volume with tiny latency, route users to a nearby or healthy server, and stay up under floods and DDoS. Design caching/TTLs, geo routing, and resilience.",
  requirements: [
    "Answer authoritative queries for domains the service hosts",
    "Recursively resolve names not owned by the service, caching results",
    "Serve answers with very low latency at massive query volume",
    "Route clients to a geographically/latency-appropriate or healthy endpoint",
    "Honor and reason about TTLs for cache freshness",
    "Constraint: millions of queries/sec globally, resilience to query floods and DDoS",
  ],
  scale:
    "Millions of queries/sec globally, answers are small UDP-friendly records, strong popularity skew (a few domains dominate), global user base",
  referenceArchitecture:
    "Two roles. Authoritative: for domains the service hosts, an authoritative fleet holds the zone data (the records) and answers queries for those names definitively; zones are served from many geographically distributed nodes announced via anycast so a query is answered by the nearest point of presence, and the fleet is replicated and read-mostly (zone updates propagate out of band). Recursive: for names not owned, a recursive resolver walks the hierarchy (root → TLD → authoritative) on a cache miss, then caches the answer for its TTL so subsequent lookups are served locally — caching is what makes recursion cheap, since the head of the namespace is tiny and hot. TTLs are the freshness knob: short TTLs mean fresher answers but more upstream queries and less cache benefit; long TTLs mean cheaper serving but slow propagation of changes — the candidate should reason about that trade and about negative caching (caching NXDOMAIN) too. Latency: answers are served from memory at anycast edge nodes near the user, and because a handful of names dominate traffic, cache hit rates are extremely high; UDP keeps round-trips minimal. Geo/latency routing: the service can return different answers based on the querier's location/proximity (geo-DNS / latency-based routing), often combined with health checks so a failing endpoint is pulled from rotation — turning DNS into a coarse global load balancer. Resilience: anycast itself absorbs and localizes floods (attack traffic hits the nearest PoP rather than one target), massive over-provisioning and rate limiting per source shed abusive volume, response-rate limiting mitigates amplification/reflection abuse, and the read-mostly replicated design means no single node is a chokepoint. Capacity: millions of qps × tiny answers is a memory-and-network problem, not compute — anycast PoPs, in-memory caches, and horizontal edge scaling carry it; the authoritative data itself is small. Equally valid: DNSSEC for answer integrity, EDNS client-subnet for finer geo routing, and separating resolver caches per PoP with a shared warm tier.",
  rubric: [
    {
      key: "authoritative-recursive",
      title: "Authoritative & recursive resolution",
      weight: 25,
      criteria:
        "The candidate cleanly separates answering definitively for owned zones from resolving foreign names by walking the hierarchy, and can trace a query through both paths. They treat zone data as replicated and read-mostly with out-of-band updates, and understand what 'authoritative' vs 'cached' means for an answer's authority.",
    },
    {
      key: "caching-ttl",
      title: "Caching & TTL trade-offs",
      weight: 30,
      criteria:
        "Caching is identified as what makes resolution cheap and fast, and the candidate reasons explicitly about TTL as the freshness-vs-load knob — short TTLs cost upstream traffic and cut cache benefit, long TTLs slow propagation of changes. They exploit the heavy popularity skew for high hit rates and consider negative caching. The candidate ties cache behavior to the latency budget rather than treating caching as a bolt-on.",
    },
    {
      key: "geo-routing",
      title: "Geo / latency-based routing",
      weight: 20,
      criteria:
        "Clients are steered to a nearby or healthy endpoint — answers vary by querier proximity/location and integrate health so failing endpoints drop out of rotation, effectively using resolution as global traffic direction. The candidate reasons about how proximity is determined and the tension between routing accuracy and cache reuse (an answer tailored per-location is less cacheable).",
    },
    {
      key: "resilience-scale",
      title: "Resilience & scale under floods",
      weight: 25,
      criteria:
        "The design serves millions of qps at low latency and withstands floods/DDoS: answers served from memory at distributed edge points near users (anycast localizing both traffic and attacks), over-provisioning, per-source rate limiting, and mitigation of amplification/reflection abuse. The candidate frames this as a memory-and-network problem, not compute, and explains why no single node is a chokepoint.",
    },
  ],
  seniorAdditions: [
    "DNSSEC (or equivalent) so answers are cryptographically verifiable and can't be spoofed by an on-path attacker",
    "Amplification/reflection abuse mitigation (response-rate limiting, refusing to be an open resolver) given DNS's role in DDoS",
    "Finer-grained geo routing (client-subnet awareness) and the cache-fragmentation cost it introduces",
    "Zone update propagation strategy and how fast a record change actually reaches users given caches downstream you don't control",
    "Multi-layer caching (per-PoP resolver cache plus a shared warm tier) and cache poisoning defenses",
  ],
  followUps: [
    "Walk me through a resolution for a name we don't host, from the user's first query to the cached answer.",
    "You set a record's TTL to one hour, then need to change it urgently. Why can't you just make everyone see the new value instantly?",
    "A domain you host comes under a huge query flood. What in your design keeps it up, and why doesn't it take out other domains?",
    "You return different IPs based on where the user is. How does that interact with caching, and what breaks if a resolver is far from its users?",
    "DNS is a favorite DDoS amplification vector. What stops your service from being abused to attack someone else?",
  ],
};
