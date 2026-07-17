import type { Problem } from "./types";

export const logAggregation: Problem = {
  id: "log-aggregation",
  title: "Design a log aggregation system",
  blurb:
    "Firehose in, search out: ingest millions of log lines a second, index them for full-text search, return queries fast, and tier old data down before it bankrupts you.",
  prompt:
    "Design a log aggregation and search system like Splunk or the ELK stack. Every service across a large platform ships its logs to this system; engineers then search across all of it — full-text queries, filters by service/host/time, tailing a live stream during an incident — and expect results fast even over huge volumes. The tension is that log volume is enormous and mostly never read, so you must ingest a firehose reliably, index it so search is fast, and keep storage cost sane by tiering or expiring old data. Tell me how ingestion handles the volume and bursts, how logs are indexed for full-text and filtered search, how a query executes across the data, and how retention and tiering keep cost bounded.",
  requirements: [
    "Ingest high-volume logs from thousands of services/hosts reliably, absorbing bursts",
    "Index logs for full-text search plus structured filters (service, host, level, time range)",
    "Execute interactive queries over large time ranges and return results fast",
    "Support live tailing of a stream during incidents",
    "Bound storage cost with retention and tiering: recent data hot/fast, old data cheap or gone",
    "Don't lose logs under load, and don't let a log spike take down producers",
  ],
  scale:
    "~5M log lines/sec at peak (single-digit TB/day ingested), thousands of producers, retention measured in weeks-to-months, queries mostly hit the recent window but occasionally scan far back; the vast majority of ingested data is never queried",
  referenceArchitecture:
    "The shape is a classic ingest-index-query pipeline where the firehose volume and the fact that most data is never read drive every decision. Ingestion: producers ship logs through a local agent/forwarder that buffers and batches, into a durable, high-throughput buffer (a partitioned log/stream) that decouples producers from indexers — this is the shock absorber that absorbs bursts and lets producers keep running (fire-and-forget) even when the indexing tier is behind, so a log spike never backpressures into the applications. From the buffer, an indexing tier consumes, parses/enriches (structure fields, attach service/host/level/timestamp), and writes to the search store. Indexing: the query pattern is full-text plus structured filters over time ranges, so the store is an inverted-index/search engine partitioned by time (time-bucketed indices) and typically sharded by time and/or source — time partitioning is what makes 'last 15 minutes' cheap and lets old buckets be aged out as whole units. Query execution: a query fans out to the shards covering the requested time range, each searches its inverted index in parallel, and results are merged/ranked; scoping by time means most interactive queries touch only recent hot shards, while a rare deep scan hits more (and slower/colder) shards. Live tail is served off the ingest stream (or the newest hot index) rather than by repeatedly re-querying storage. Retention/tiering is the cost lever and the reason the design is affordable: recent data lives on fast hot storage fully indexed; as it ages it rolls to warm then cold tiers (cheaper storage, possibly reduced/aggregated indexing) and is finally deleted at the retention horizon — because indices are time-bucketed, tiering and expiry are cheap bulk operations on whole buckets. Reliability: the durable buffer gives at-least-once delivery so an indexer crash doesn't lose logs (it resumes from its offset), and backpressure is handled by buffering/sampling/dropping low-value logs at the edge rather than stalling producers. Capacity: single-digit TB/day is large but the killer is that you index and store far more than anyone reads, so the levers are aggressive tiering, index-only-what's-queried, and time partitioning — sizing hot storage for the recent query window, not the full retention. Equally valid: ELK (Elasticsearch/OpenSearch) behind Kafka + Logstash/Fluentd, Splunk, or a Loki-style design that indexes only labels and keeps raw logs cheap — the properties (decoupling durable ingest buffer, time-partitioned searchable index, time-scoped parallel query, tiered retention, producer-safe backpressure) are what matter.",
  rubric: [
    {
      key: "ingest-reliability",
      title: "High-volume ingest & producer safety",
      weight: 30,
      criteria:
        "Ingestion absorbs the firehose and bursts through a durable buffer that decouples producers from indexing, so a spike or a slow indexing tier never backpressures into or takes down the applications producing logs, and logs aren't lost when an indexer fails (resumable/at-least-once). The candidate reasons about buffering, backpressure, and what to drop or sample when overloaded. Separates a great answer: the buffer as a shock absorber, not just a pipe.",
    },
    {
      key: "indexing-search",
      title: "Indexing for full-text & filtered search",
      weight: 25,
      criteria:
        "Logs are indexed so both full-text search and structured filters (service/host/level/time) are fast, using time-partitioned indices so recent-window queries are cheap and old data ages out as whole units. The candidate matches the index design to the query pattern rather than assuming a plain database can full-text-search TBs/day, and reasons about the write amplification of indexing everything.",
    },
    {
      key: "query",
      title: "Query execution & latency",
      weight: 20,
      criteria:
        "A query fans out across the shards covering the requested time range, searches in parallel, and merges results, so interactive queries over the recent window return fast while deep historical scans are understood to be slower/costlier. Live tail is served off the fresh stream rather than by re-polling storage. The candidate reasons about why time-scoping is what keeps the common query cheap.",
    },
    {
      key: "retention-cost",
      title: "Retention, tiering & cost control",
      weight: 25,
      criteria:
        "Storage cost is bounded by tiering (hot/warm/cold) and expiry, exploiting that most data is never read — hot storage is sized for the recent query window, not the full retention horizon, and time-bucketed indices make tiering/expiry cheap bulk operations. The candidate treats runaway storage cost as the central problem of the system, not an afterthought, and can trade retention against spend.",
    },
  ],
  seniorAdditions: [
    "Edge sampling/filtering and log-level throttling so low-value debug spew never enters the expensive index path",
    "A durable, offset-based ingest buffer giving replayable at-least-once delivery, so reindexing or an indexer outage loses nothing",
    "Rollups/aggregations of high-cardinality logs into metrics so dashboards don't repeatedly scan raw logs",
    "Index lifecycle management: hot→warm→cold→delete with reduced replicas/indexing on colder tiers, driven by time-bucketed indices",
    "Multi-tenancy and per-team quotas/rate limits so one noisy service can't exhaust ingest or blow the shared storage budget",
  ],
  followUps: [
    "A service starts logging 100x its normal volume. What happens to it, to other services' logs, and to your storage bill?",
    "During an incident an engineer tails a live stream while also searching the last week. How are those two served differently?",
    "The indexing tier falls behind by an hour. Are logs lost? What do producers do meanwhile?",
    "A query scans the full retention window versus the last 15 minutes. Why is one fast and the other slow, and how do you keep the common case cheap?",
    "You retain 30 days but 95% of queries hit the last day. How does that shape where the data physically lives?",
  ],
};
