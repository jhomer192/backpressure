import type { Problem } from "./types";

export const metricsMonitoring: Problem = {
  id: "metrics-monitoring",
  title: "Design a metrics & monitoring system",
  blurb:
    "Swallow billions of time-series points a day, keep them queryable for a year, and don't let cardinality blow up the index.",
  prompt:
    "Design the system behind a metrics dashboard: services across the fleet emit numeric measurements over time — request latency, CPU, queue depth, error counts — each tagged with labels like host, region, endpoint, status_code. Engineers query it to draw graphs over arbitrary time ranges (last 5 minutes, last 90 days) and to define alerts that fire when a metric crosses a threshold. Tell me how points get ingested, how they're stored so both a 5-minute zoom and a 1-year overview are fast, and how alerting works.",
  requirements: [
    "Ingest tagged numeric samples (metric name + label set + timestamp + value) from the whole fleet",
    "Query aggregates over arbitrary time ranges, grouped and filtered by labels",
    "Retain data for a long horizon (e.g. a year) without storing raw resolution forever",
    "Evaluate alerting rules continuously and fire with low latency",
    "Label combinations create very high cardinality — the system must not fall over as unique series explode",
  ],
  scale:
    "~10 billion data points/day (~100k+ samples/sec sustained, higher at peak); tens of millions of active unique series; queries span seconds to a full year of history",
  referenceArchitecture:
    "Agents on each host batch samples and push (or are scraped) to a horizontally-scaled ingestion tier that shards by series identity (a hash of metric name + sorted labels) so all points for one series land on the same partition and stay time-ordered. Storage is a purpose-built time-series layout: points for a series are appended and heavily compressed (delta-of-delta on timestamps, XOR/columnar on values), which turns billions of points/day into a tractable byte volume, and an inverted index maps label key/value pairs to series IDs so a query can resolve 'endpoint=/checkout AND region=us' to the matching series without scanning everything. Retention is tiered by rollup: a background process continuously downsamples raw points into coarser resolutions (1m → 5m → 1h) with pre-aggregated min/max/sum/count, and old raw data is expired; a query planner picks the coarsest resolution that satisfies the requested range so a 1-year graph reads pre-rolled buckets, not a year of raw points. Alerting runs as continuous rule evaluation over recent windows (its own read path or a streaming pipeline), firing to a notifier with dedupe/grouping so a fleet-wide outage is one alert, not ten thousand. Capacity: 100k+ samples/sec forces batching, sharded ingest, and compression; the real killer is cardinality — a single unbounded label (user_id, request_id) can create millions of one-point series and blow up the index, so the design must bound or reject high-cardinality labels. Equally valid: Prometheus-style scrape + local TSDB + remote write, a columnar OLAP store (e.g. ClickHouse) over wide events, or managed offerings — the properties matter, not the product.",
  rubric: [
    {
      key: "ingest-path",
      title: "Ingestion at write scale",
      weight: 25,
      criteria:
        "The write path absorbs 100k+ samples/sec: samples are batched and ingestion is sharded so no single node takes the firehose, with a partitioning key that preserves whatever locality the storage model needs (keeping a series contiguous and time-ordered for a purpose-built TSDB, or batched columnar writes for an OLAP layout) and a story for backpressure when a burst outpaces storage. The candidate does real capacity math rather than assuming one node can swallow the stream.",
    },
    {
      key: "storage-cardinality",
      title: "Storage model & cardinality control",
      weight: 30,
      criteria:
        "Storage exploits the shape of time-series (append-mostly, per-series, compressible) so billions of points/day is affordable, and label filtering is efficient — an inverted index from label→series, or a columnar layout with sparse indexes — rather than brute-forcing every series. Critically, the candidate identifies cardinality as the failure mode — an unbounded label creating millions of series — and bounds or rejects it. Separates a great answer: naming what actually explodes (the index/memory), not just 'store it in a DB'.",
    },
    {
      key: "rollups-retention",
      title: "Rollups, downsampling & retention",
      weight: 20,
      criteria:
        "Long retention is achieved by storing multiple resolutions, not raw forever: data is downsampled into coarser pre-aggregated buckets and raw is expired, and a query over a wide range reads the appropriate coarse resolution instead of scanning raw. The candidate keeps enough (min/max/sum/count) that rolled-up data still answers percentile/rate questions honestly.",
    },
    {
      key: "query-alerting",
      title: "Query & alert evaluation",
      weight: 25,
      criteria:
        "Range queries are efficient because the layout is time-partitioned and the planner selects resolution by range; alerting is continuous evaluation over recent windows that fires with low latency, and handles the practical hazards — dedupe/grouping so one incident isn't ten thousand alerts, and missing-data/staleness so a dead emitter is distinguishable from a healthy zero.",
    },
  ],
  seniorAdditions: [
    "Cardinality guardrails: per-metric series budgets, label allow-lists, and rejecting/aggregating-away unbounded labels at ingest before they poison the index",
    "Hot/warm/cold tiering (recent in fast memory/SSD, old rolled-up in object storage) driven by the read-recency skew",
    "Exemplars / trace links or histograms so latency percentiles survive downsampling instead of being averaged into meaninglessness",
    "Alert evaluation isolated from ad-hoc dashboard queries so a heavy query can't delay a page",
    "A downsampling/compaction pipeline that is idempotent and can backfill after an outage without double-counting",
  ],
  followUps: [
    "An engineer adds request_id as a label. What happens to your storage and query layer over the next hour?",
    "A user graphs error rate over the last 12 months. Which bytes actually get read, and why isn't it a year of raw points?",
    "How do you compute a p99 latency over a year when you've thrown away the raw samples?",
    "A whole region goes dark and 40,000 hosts stop reporting. How many alerts fire, and how do you make it one useful page?",
    "How do you tell the difference between 'metric value is genuinely zero' and 'the emitter is dead'?",
  ],
};
