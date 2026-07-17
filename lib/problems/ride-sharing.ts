import type { Problem } from "./types";

export const rideSharing: Problem = {
  id: "ride-sharing",
  title: "Design Uber (ride matching)",
  blurb:
    "A firehose of moving GPS pings, a fast nearby-driver lookup, and a one-to-one match that can't double-book.",
  prompt:
    "Design the matching core of a ride-hailing service like Uber. Drivers' phones report their GPS location every few seconds. When a rider requests a trip, the system must quickly find nearby available drivers, match one to the rider, and then track that trip from request through pickup to drop-off. Focus on ingesting locations, finding nearby drivers fast, and the matching itself.",
  requirements: [
    "Ingest frequent location updates from millions of drivers",
    "Find available drivers near a rider's pickup point quickly",
    "Match a rider to exactly one driver, and a driver to exactly one rider",
    "Track a trip through its lifecycle states",
    "Do all of this at low latency despite the location write volume",
  ],
  scale:
    "~Several million active drivers each pinging every ~4s (≈1M+ location writes/sec), millions of trips/day, matches expected within a second or two; demand clusters in dense cities.",
  referenceArchitecture:
    "Driver apps send location pings to a stateless ingestion tier that updates a fast in-memory geospatial index rather than a durable DB per ping — at ~1M writes/sec, persisting every ping to disk is the wrong default. The latest position lives in memory (e.g. Redis geo, or an in-memory quadtree / H3 / geohash grid), optionally sampled to durable storage for trip history. Space is partitioned by a geospatial scheme — geohash prefixes, an S2/H3 cell id, or a quadtree — so 'drivers near (lat,lng)' becomes a bounded lookup of the rider's cell plus its neighbors. Matching queries the index for available drivers in that neighborhood, ranks by ETA/distance, and offers the trip; a dispatch/state service owns the trip state machine (requested → offered → accepted → arriving → in-progress → completed/cancelled) and guarantees each driver and rider is committed to exactly one trip via an atomic claim, so two riders can't grab the same driver. The location index is sharded by region so dense cities scale independently. Capacity: pings dominate writes while matching QPS is far lower, so the hard parts are the location write volume plus consistent one-to-one matching under concurrency. Equally valid: quadtree vs. fixed geohash grid vs. H3, and pub/sub of driver locations vs. polling a geo-index.",
  rubric: [
    {
      key: "ingestion",
      title: "Location ingestion at write scale",
      weight: 25,
      criteria:
        "The ~1M-writes/sec location stream is handled without a durable write per ping: latest position kept in a fast in-memory structure, the candidate distinguishing ephemeral current-location from historical trails and sizing the actual write rate rather than treating pings like normal DB writes.",
    },
    {
      key: "geospatial",
      title: "Geospatial indexing & nearby query",
      weight: 30,
      criteria:
        "'Find drivers near a point' is a bounded index lookup, not a scan: a concrete spatial scheme (geohash/quadtree/S2/H3 or equivalent) with correct handling of cell-boundary neighbors and variable driver density, and reasoning about cell size versus how many candidates come back.",
    },
    {
      key: "matching",
      title: "Matching & trip state machine",
      weight: 25,
      criteria:
        "A rider and driver end up committed to exactly one trip: an atomic claim/offer that prevents double-booking a driver under concurrent requests, plus a clear trip lifecycle with transitions for accept, cancel, no-show, and disconnect.",
    },
    {
      key: "partitioning",
      title: "Partitioning & reliability",
      weight: 20,
      criteria:
        "The design scales geographically and survives failure: the index is partitioned by region so dense areas don't bottleneck the world, and there's explicit handling for dropped pings, a driver going offline mid-trip, and stale positions — a driver whose pings stop must age out (by any mechanism, e.g. a TTL on the position) so matching never offers a rider a driver who is no longer actually there.",
    },
  ],
  seniorAdditions: [
    "Batched/predictive dispatch — briefly hold requests to match globally rather than greedily first-come-first-served",
    "TTL on positions so stale locations age out and aren't matched against",
    "Hotspot handling for a cell that suddenly holds thousands of drivers (airport, stadium)",
    "ETA computed over the road network / routing rather than straight-line distance",
    "Graceful rematch when an offered driver declines or cancels, without stranding the rider",
  ],
  followUps: [
    "A rider sits exactly on a geohash boundary — how do you not miss the closest driver just over the line?",
    "Two riders request the same lone driver at once — how do you guarantee only one gets them?",
    "Do you really need every ping durably stored? What do you actually lose if you drop 10% of them?",
    "An airport dumps 5,000 drivers into one cell — what breaks in your index and how do you fix it?",
    "A driver's phone loses signal mid-trip — how does the trip state stay correct?",
  ],
};
