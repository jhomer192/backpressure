import type { Problem } from "./types";

export const dataWarehouse: Problem = {
  id: "data-warehouse",
  title: "Design a data warehouse",
  blurb:
    "Answering analytical questions over trillions of rows in seconds — by scanning only the columns and partitions you need, and by paying for compute and storage independently.",
  prompt:
    "Design the analytical data warehouse that a company's analysts and BI dashboards run on. It bulk-ingests data from operational databases, event streams, and third-party feeds, and lets analysts run ad-hoc SQL — big aggregations, joins, and window functions — over years of history. Queries scan billions to trillions of rows and are expected back in seconds to low minutes, not hours. Loads happen continuously and in large batches, and the system must stay responsive to interactive queries while those loads run.",
  requirements: [
    "Bulk-ingest large batches and continuous feeds from many sources into queryable tables",
    "Run ad-hoc analytical SQL (large scans, aggregations, joins, window functions) over years of history",
    "Return interactive queries in seconds to low minutes despite scanning very large tables",
    "Let heavy load jobs and heavy queries run at the same time without starving each other",
    "Support many concurrent analysts and scheduled dashboard refreshes",
  ],
  scale:
    "Petabyte-scale total storage, tables with hundreds of billions to trillions of rows, tens to low-hundreds of TB scanned per busy day, hundreds of concurrent queries at peak, and continuous plus hourly/daily batch loads",
  referenceArchitecture:
    "The defining choice is a columnar, analytics-oriented layout rather than a row store: analytical queries touch a few columns out of many but a huge number of rows, so storing each column contiguously (e.g. Parquet/ORC-style, dictionary- and run-length-encoded, compressed) means a query reads only the columns it references and benefits from far better compression and vectorized scans. On top of columnar layout, the table is physically organized to skip data the query can't need: partitioning by a coarse key (usually time — e.g. daily partitions) so a date-filtered query prunes whole partitions, and clustering/sort ordering within partitions plus per-block min/max (zone map) statistics so the engine skips blocks whose value ranges can't match the predicate. That data-skipping is what turns a trillion-row table into a few-billion-row scan. The second defining choice is separation of storage and compute: data lives in cheap, durable object storage as the single source of truth, and stateless compute clusters (query engines / virtual warehouses) read from it on demand. This lets you scale query horsepower independently of data volume, spin compute up and down with load, run isolated clusters for different workloads off the same data, and pay for compute only when querying. A distributed MPP query engine plans each query into stages, shuffles/partitions data across worker nodes for joins and aggregations, and streams results back; a coordinator handles planning, and a metadata/catalog service tracks schemas, partitions, and file statistics used for pruning. Ingestion is bulk-oriented: batch loads land large immutable files (staged, then committed as new partitions/snapshots), and streaming feeds micro-batch into the same tables; because analytical stores favor append and large writes over row-level mutation, updates/deletes are handled by merge/compaction or copy-on-write table formats rather than in-place edits. Concurrency and load isolation come from separating loading compute from query compute (or from workload-management queues) so a big backfill doesn't starve interactive dashboards. Capacity: at petabyte scale the win is entirely in NOT scanning — columnar projection, partition pruning, and block skipping routinely cut a query's real I/O by orders of magnitude; a naive full row-store scan of a trillion-row table would blow the latency budget by itself. Equally valid: a cloud warehouse (Snowflake/BigQuery-style) vs a lakehouse (open table format like Iceberg/Delta over object storage with an engine like Trino/Spark); the non-negotiables are columnar storage, physical data-skipping via partitioning/clustering, MPP distributed execution, and decoupled elastic compute over durable shared storage.",
  rubric: [
    {
      key: "columnar-storage",
      title: "Columnar layout & compression",
      weight: 25,
      criteria:
        "Data is stored column-oriented so an analytical query reads only the columns it references, not whole rows, and the candidate can explain why this plus columnar compression/encoding and vectorized scans is the right layout for wide-scan-few-column workloads — and why a row store would be wrong here.",
    },
    {
      key: "data-skipping",
      title: "Partitioning, clustering & pruning",
      weight: 30,
      criteria:
        "The table is physically organized so most queries avoid scanning most of the data: a coarse partition key (typically time) that lets whole partitions be pruned, plus clustering/sort order and per-block statistics so blocks whose value ranges can't match a predicate are skipped. Candidate reasons about how much of a trillion-row table a well-filtered query actually touches, and how a bad partition/cluster choice defeats it.",
    },
    {
      key: "storage-compute-separation",
      title: "Separation of storage & compute",
      weight: 25,
      criteria:
        "Durable shared storage is the source of truth and query compute is elastic and independent of it, so compute scales with load rather than data volume, different workloads run on isolated compute over the same data, and you pay for compute only when querying. Candidate contrasts this with a tightly-coupled node-local-storage design and can say what each approach costs.",
    },
    {
      key: "ingest-concurrency",
      title: "Bulk ingest & workload isolation",
      weight: 20,
      criteria:
        "Ingestion is bulk/append-oriented (large immutable writes committed as new partitions/snapshots; updates handled by merge/compaction or copy-on-write rather than in-place row edits), and heavy loads are isolated from interactive queries so neither starves the other. Candidate handles distributed query execution (planning, shuffle/partitioned joins and aggregations) and many concurrent analysts coherently.",
    },
  ],
  seniorAdditions: [
    "Materialized views / rollup aggregates or result caching for repeated dashboard queries, with a story for keeping them fresh as new data lands",
    "An open table format (Iceberg/Delta/Hudi-style) giving snapshot isolation, time travel, and safe concurrent writes without locking readers",
    "Cost/performance governance: right-sizing compute clusters per workload, spilling vs. scaling, and detecting/killing runaway scans",
    "Schema evolution and partition evolution without rewriting history, plus late-arriving-data handling in time-partitioned tables",
    "Choosing partition and clustering keys from actual query predicates, and monitoring pruning effectiveness (bytes scanned vs. bytes returned) as a first-class metric",
  ],
  followUps: [
    "An analyst runs `SELECT ... WHERE country = 'US'` on a table partitioned by day. How much data does that touch, and what would you change so it touches less?",
    "A daily backfill job and the CEO's dashboard refresh hit the warehouse at the same time. How do you keep the dashboard fast?",
    "Your storage is separate from compute. What is now slow that wouldn't be on a local-disk warehouse, and how do you hide that latency?",
    "You need to update yesterday's rows because a source sent corrections. How do you apply row-level changes in a store built for large append-only writes?",
    "Bytes-scanned on a common query doubled month over month even though the result size didn't. What do you look at first?",
  ],
};
