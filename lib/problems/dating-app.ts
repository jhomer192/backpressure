import type { Problem } from "./types";

export const datingApp: Problem = {
  id: "dating-app",
  title: "Design a dating app (matching)",
  blurb:
    "Serve a fresh, nearby, never-repeated stack of candidates to millions swiping in real time — then catch the mutual like.",
  prompt:
    "Design the core of a dating app like Tinder or Hinge. Each user opens the app and is shown a stack of other users' profiles one at a time; they swipe right (like) or left (pass). When two people both swipe right on each other, it's a match and both get notified so they can chat. The feed of candidates should reflect the user's location and preferences, and users should not keep seeing profiles they've already swiped on.",
  requirements: [
    "Given a user, produce a ranked stack of candidate profiles to swipe on",
    "Candidates must respect location radius and preference filters (age, gender, distance)",
    "Never re-show a profile the user has already swiped on",
    "Detect a mutual like and create a match + notification for both users",
    "The constraint that makes it hard: candidate generation must feel instant while excluding everyone already seen, across a 100M-user pool with billions of prior swipes",
  ],
  scale:
    "~100M total users, ~10M daily actives, ~1.5B swipes/day (~17k swipes/sec average, several times that at evening peak); a heavy user may accumulate tens of thousands of prior swipes",
  referenceArchitecture:
    "Split the problem into candidate generation, ranking, and the match write path. Users' locations are indexed in a geospatial structure — a geohash / S2-cell index or a spatial DB — so 'people within N km of me' is a bounded cell scan rather than a full-table distance computation. A candidate service queries nearby cells, applies preference filters (age/gender/distance), then subtracts everyone this user has already swiped on. That exclusion is the crux: with tens of thousands of prior swipes per user you cannot filter row-by-row at request time, so most designs precompute or cache a per-user 'seen set' (e.g. a Bloom filter or a compact set kept in memory/KV) and either over-fetch candidates and filter in memory or pre-materialize a recommendation queue per active user that a background job refills. Swipes are a firehose of small writes: append them to a partitioned store keyed by (swiper, target) and, on a right-swipe, check whether the reciprocal (target, swiper) right-swipe already exists — if so, write a match row and enqueue notifications to both. That reciprocal check is a single keyed lookup, and matches can be produced asynchronously off a swipe event stream so the swipe ack stays fast. Capacity: 17k swipes/sec is modest to store but the read amplification of candidate generation is the cost center. Equally valid alternatives: precomputed recommendation queues (Elo/ML-ranked offline) vs. live query-time generation; geohash prefix scans vs. S2/H3 cells vs. PostGIS; Bloom filter seen-sets (accept rare false 'already seen') vs. exact sets in a KV store.",
  rubric: [
    {
      key: "candidate-generation",
      title: "Geospatial candidate generation",
      weight: 30,
      criteria:
        "Nearby candidates are found via a spatial index or bucketed location scheme so radius queries are bounded rather than scanning all users, and preference filters are applied without a full scan. A strong answer reasons about candidate pool size per query and how ranking/freshness is layered on, not just distance.",
    },
    {
      key: "seen-exclusion",
      title: "Never-repeat exclusion at scale",
      weight: 25,
      criteria:
        "The design excludes already-swiped profiles by some mechanism that stays cheap as a user's swipe history grows into the tens of thousands — a compact seen-set, precomputed queue, or probabilistic filter — rather than filtering the full history per request. Great answers name the tradeoff their choice makes (memory, false positives, or staleness).",
    },
    {
      key: "match-write-path",
      title: "Mutual-like detection & write path",
      weight: 20,
      criteria:
        "A right-swipe triggers a bounded reciprocal-existence check that produces a match and notifies both sides, without scanning. The candidate keeps the swipe acknowledgment fast (e.g. match creation and notification off the critical path) and handles the concurrent mutual-like race so two simultaneous right-swipes yield exactly one match row and one notification each — not zero, not two — via an ordering, unique key, or atomic check-and-set rather than a plain read-then-write.",
    },
    {
      key: "throughput-storage",
      title: "Swipe throughput & storage",
      weight: 25,
      criteria:
        "Swipes are modeled as a high-volume append stream with a partitioning/keying scheme that supports both the write firehose and the per-user reciprocal lookup, with capacity math roughly matching the stated scale. Strong answers separate the write-heavy swipe log from the read-heavy candidate path and justify the datastore for each.",
    },
  ],
  seniorAdditions: [
    "Offline ranking (Elo / ML relevance) that refills per-user recommendation queues so ranking cost is off the request path",
    "Shaping the funnel for fairness — throttling exposure of hyper-popular profiles and boosting new users so the pool doesn't collapse to a few faces",
    "Handling location updates and travel: re-bucketing a user across cells without dropping them from others' in-flight queues",
    "Abuse and safety: bots, spam right-swipe-everyone accounts, blocked-user exclusion folded into the same seen-set path",
    "Consistency of the reciprocal check under concurrent swipes so a simultaneous mutual like produces exactly one match, not zero or two",
  ],
  followUps: [
    "A user in a dense city has already swiped on 40,000 people — walk me through exactly what happens when they open the app and how you avoid re-showing anyone.",
    "Two users right-swipe each other within the same second. How does your design guarantee exactly one match record and one notification each?",
    "A celebrity gets 500k right-swipes in a day. What in your design falls over, and what protects it?",
    "How does your candidate generation change when someone flies from New York to Tokyo and opens the app?",
    "If you precompute recommendation queues, how stale can they get before it hurts, and how do you refill them?",
  ],
};
