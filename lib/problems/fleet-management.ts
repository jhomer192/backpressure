import type { Problem } from "./types";

export const fleetManagement: Problem = {
  id: "fleet-management",
  title: "Design a fleet management system",
  blurb:
    "A million vehicles pinging their location every few seconds, and someone needs to know the instant a truck leaves its route.",
  prompt:
    "Design a fleet management platform like Samsara or Verizon Connect. Hundreds of thousands of vehicles — trucks, vans, cars — continuously report telemetry: GPS location, speed, fuel, engine diagnostics. Operators watch a live map of where everything is, draw geofences and get alerted when a vehicle enters or leaves one, dispatch and route drivers, and get alerts on events like speeding or a breakdown. Walk me through how you ingest that firehose of telemetry, keep a live view of the fleet, evaluate geofences and alerts in real time, and let dispatchers act on it.",
  requirements: [
    "Ingest continuous telemetry (location + sensor data) from a very large fleet of vehicles",
    "Show operators a real-time view of where every vehicle is",
    "Evaluate geofences and rules continuously and alert when conditions are met (enter/exit, speeding, idle, fault)",
    "Support dispatch and routing — assign jobs and compute routes",
    "The constraint that makes it hard: this is a relentless high-rate write firehose from unreliable, intermittently-connected edge devices, and geofence/alert evaluation must happen against that stream in near-real-time, not in a nightly batch",
  ],
  scale:
    "~1M vehicles, each reporting every 1–30s → on the order of 100k+ telemetry events/sec sustained; devices go offline in tunnels/dead zones and buffer, then dump; geospatial queries over the whole fleet; alert latency target of seconds, not minutes",
  referenceArchitecture:
    "This is a write-dominated, time-series + geospatial streaming problem with an unreliable edge. Devices are intermittently connected, so the ingest edge must tolerate buffered bursts (a truck comes out of a tunnel and dumps ten minutes of backlog with old timestamps) — meaning event time ≠ arrival time and the pipeline must key on device timestamps and handle out-of-order/late data. Ingest terminates at a horizontally-scalable gateway (often MQTT or a lightweight protocol suited to constrained links) that authenticates devices and drops raw events onto a durable, partitioned log/stream (e.g. Kafka), partitioned by vehicle so one vehicle's events stay ordered. From the stream, several consumers fan out: (1) a stream-processing layer that maintains current vehicle state and evaluates geofences and rules continuously — the hot path — keeping the fleet's latest positions in a fast store for the live map and running each new position against the geofences relevant to that vehicle's area (spatially indexed, e.g. geohash/R-tree/H3 cells, so you don't test every fence against every point); (2) a time-series/telemetry store for history, trips, and analytics, where raw high-rate data is downsampled/rolled up; (3) alerting that emits when a rule fires, deduped and rate-limited so a flapping sensor doesn't spam. The live map is served from the latest-state store, pushed to operator dashboards over a real-time channel rather than polled per vehicle. Dispatch/routing is a separate lower-rate request/response concern (route computation, ETA) reading current positions. Capacity: 100k+ events/sec sustained is the core sizing driver; the trick is that reads (dashboards, geofence checks) must not contend with the write firehose, hence separating hot latest-state from cold history. Equally valid variations: MQTT vs. HTTP vs. custom UDP ingest; geohash vs. H3 vs. R-tree spatial indexing; a purpose-built time-series DB vs. a partitioned wide-column store; stream processor (Flink/Kafka Streams) vs. a custom consumer for rule evaluation.",
  rubric: [
    {
      key: "ingest-firehose",
      title: "High-rate ingest from an unreliable edge",
      weight: 30,
      criteria:
        "The design absorbs a sustained high-rate write firehose and buffers into a durable, partitioned intake so a spike can't lose data — by any mechanism. Critically, the candidate confronts the intermittent edge: devices buffer while offline then dump backlog, so event-time differs from arrival-time and the pipeline must handle out-of-order/late data keyed on device timestamps. A great answer sizes the events/sec and explains why ordering-per-vehicle matters.",
    },
    {
      key: "realtime-state-geofencing",
      title: "Live state & continuous geofence/rule evaluation",
      weight: 30,
      criteria:
        "Current fleet position is maintained as fast-changing state and geofences/rules are evaluated continuously against the incoming stream in near-real-time, not batch. The candidate uses spatial indexing so each position is only tested against relevant fences rather than all-against-all, and keeps this hot evaluation off the historical store. Strong answers quantify why naive all-fences-per-point doesn't scale and how they bound alert latency.",
    },
    {
      key: "storage-separation",
      title: "Hot/cold separation & telemetry storage",
      weight: 20,
      criteria:
        "Reads (live map, history queries) are isolated from the write firehose — latest-state served from a fast store, high-rate history in a time-series/downsampled store — so dashboards and analytics don't contend with ingest. The candidate reasons about retention, rollups/downsampling of raw high-rate data, and matches storage choices to access patterns rather than dumping everything in one database.",
    },
    {
      key: "alerting-dispatch",
      title: "Alerting, dispatch & operator delivery",
      weight: 20,
      criteria:
        "Alerts are delivered promptly and sanely — deduped/rate-limited so a flapping sensor doesn't spam, and pushed to operators over a real-time channel rather than polled per vehicle. Dispatch/routing is treated as a separate lower-rate concern reading current positions. The candidate handles the softer requirements coherently rather than hand-waving 'and then we send an alert.'",
    },
  ],
  seniorAdditions: [
    "Backfill handling for reconnecting devices — reconciling a backlog dump with out-of-order timestamps without re-firing already-evaluated geofence transitions",
    "Spatial-index sharding (geohash/H3 cells) so geofence evaluation scales horizontally by region and hot regions can be split",
    "Downsampling/rollup tiers and TTLs so raw per-second telemetry doesn't cost the same as aggregated trip history forever",
    "Alert deduplication, hysteresis, and flap suppression so a vehicle idling on a geofence boundary doesn't emit a storm of enter/exit events",
    "Graceful degradation and backpressure when ingest exceeds capacity — shedding low-value telemetry while preserving safety-critical alerts",
  ],
  followUps: [
    "A thousand trucks come out of a tunnel at once and each dumps ten minutes of buffered points with old timestamps. What happens to your geofence alerts?",
    "A vehicle idles right on the edge of a geofence and its GPS jitters across the boundary. What does the operator see, and how do you fix it?",
    "How do you evaluate a new position against geofences without checking every fence in the system for every point?",
    "The dashboard needs to show 50,000 vehicles moving on a live map. How does that data get there without melting your database?",
    "Ingest suddenly doubles. What's the first thing that falls over, and what did you build in to absorb it?",
  ],
};
