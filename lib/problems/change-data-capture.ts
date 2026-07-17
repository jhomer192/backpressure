import type { Problem } from "./types";

export const changeDataCapture: Problem = {
  id: "change-data-capture",
  title: "Design a change data capture (CDC) system",
  blurb:
    "Streaming every row-level change out of a database in commit order and delivering it to consumers without losing, reordering, or silently duplicating a single row — while the schema shifts underneath you.",
  prompt:
    "Design a system that captures every row-level change (insert, update, delete) made to a set of source databases and delivers those changes, in order, to downstream consumers — a data warehouse, a search index, caches, and other services that must stay in sync with the source. Consumers need changes for a given row in the order they happened, must not miss changes, and should be able to tolerate the pipeline crashing and resuming without ending up permanently wrong. The source tables' schemas evolve over time (columns added, types changed), and new consumers must be able to bootstrap the current state and then follow the live stream.",
  requirements: [
    "Capture inserts/updates/deletes from source databases with low lag, without heavy load on the source",
    "Deliver changes for a given row in commit order to consumers",
    "Survive crashes/restarts and resume without losing changes or permanently corrupting consumer state (effectively exactly-once)",
    "Let a new consumer snapshot the current table state and then continuously follow ongoing changes with no gap",
    "Handle source schema evolution (added/renamed/typed columns) without breaking the pipeline or consumers",
  ],
  scale:
    "Thousands of tables across many source databases, up to hundreds of thousands of row changes per second at peak, sub-second-to-seconds delivery lag targets, and many independent consumers each at their own position",
  referenceArchitecture:
    "The right capture mechanism is the database's own write-ahead/replication log (e.g. MySQL binlog, Postgres WAL/logical replication, Mongo oplog) rather than polling tables or triggers: the log already records every committed change in commit order, so reading it captures inserts/updates/deletes with low lag and minimal extra load on the source, and it naturally reflects transaction ordering. A capture/connector process tails that log per source, decodes each change into a structured event (table, op type, before/after column values, source position/LSN, transaction id, timestamp), and publishes to a durable, partitioned log/broker (e.g. Kafka) that serves as the delivery backbone. Ordering is preserved where it matters by partitioning on the row's primary key so all changes to a given row land in the same partition and are consumed in order — global cross-table ordering is neither achievable nor usually needed; per-key ordering is. Fault tolerance rests on committed source offsets: the connector records the last log position it successfully published and resumes from there after a crash, and consumers track their own offset in the broker log and resume from it — so nothing is skipped. Because at-least-once is the natural guarantee (a crash between publishing and committing an offset replays events), the system reaches effective exactly-once by making delivery idempotent at the consumer: events carry the primary key and a monotonic source position, and consumers apply them as idempotent upserts/deletes keyed by PK (ignoring or overwriting with any event whose position is ≤ what they've already applied), so a replayed event is a no-op. Bootstrapping a new consumer is the snapshot-then-stream problem: take a consistent snapshot of current table state, record the exact log position of that snapshot, load the snapshot, then start the live stream from precisely that position so there is neither a gap nor a need to reconcile — with careful handling of changes that occur during the snapshot. Schema evolution is handled by carrying schema/version metadata with events and using a schema registry with compatibility rules, so a column added at the source flows through as an additive change consumers can absorb, and incompatible changes are caught rather than silently corrupting data. Deletes and tombstones must be represented explicitly (a delete event, not an absence) so downstream stores actually remove the row. Capacity: hundreds of thousands of changes/sec is handled by partitioning the broker and parallelizing per table/shard; the source-log read is roughly sequential and cheap, and the hard engineering is in ordering guarantees, offset/position bookkeeping, and the snapshot/stream handoff — not raw throughput. Equally valid: log-based CDC via Debezium/native connectors vs a managed CDC service; the non-negotiables are log-based capture (not polling/triggers), per-key ordering via keyed partitioning, resumable offsets with idempotent apply for exactly-once-ish, a gapless snapshot→stream bootstrap, and schema-versioned events.",
  rubric: [
    {
      key: "capture-mechanism",
      title: "Log-based capture & low source impact",
      weight: 20,
      criteria:
        "Changes are captured from the database's own transaction/replication log rather than by polling tables or firing triggers, giving complete, commit-ordered insert/update/delete events with low lag and little added load on the source. Candidate can say why log-based beats query-polling (misses intermediate states, load, no deletes) and represents deletes explicitly.",
    },
    {
      key: "ordering",
      title: "Ordering guarantees",
      weight: 25,
      criteria:
        "Changes to a given row are delivered in the order they happened, achieved by keying/partitioning on the row's primary key so per-key order is preserved through the pipeline. Candidate distinguishes per-key ordering (needed, achievable) from global total ordering (not needed, not scalable) and can explain why fanning one row's changes across partitions would corrupt state.",
    },
    {
      key: "exactly-once-recovery",
      title: "Crash recovery & exactly-once-ish delivery",
      weight: 30,
      criteria:
        "The pipeline resumes from committed source/broker positions after a crash with no lost changes, and reaches effective exactly-once by making application idempotent — events carry PK + monotonic position and consumers apply idempotent upserts/deletes so a replayed event is a no-op. Candidate names at-least-once as the default and idempotency (not distributed transactions) as the practical path to correctness.",
    },
    {
      key: "bootstrap-schema",
      title: "Snapshot bootstrap & schema evolution",
      weight: 25,
      criteria:
        "A new consumer can take a consistent snapshot of current state, record the exact log position of that snapshot, and switch to the live stream from that position with no gap and no duplication window — and source schema changes flow through via versioned/registry-governed events so additive changes are absorbed and incompatible ones are caught rather than silently corrupting consumers.",
    },
  ],
  seniorAdditions: [
    "Incremental/online snapshotting (chunked, watermark-based) so bootstrapping a huge table doesn't block the live stream or lock the source",
    "Handling transaction boundaries and multi-row transactions so consumers can see atomic units, and dealing with rolled-back/uncommitted changes in the log",
    "Backpressure and lag monitoring per consumer, with alerting when a source log is about to be truncated/rotated before it's been read (data-loss risk)",
    "Compatibility policy in the schema registry (backward/forward), plus a migration path for breaking changes (dual-write, versioned topics)",
    "Idempotent sink connectors for heterogeneous targets (warehouse upsert, search index, cache invalidation) each honoring PK+position dedup",
  ],
  followUps: [
    "The pipeline crashes right after publishing a change but before recording its source offset. What happens on restart, and why doesn't the consumer end up wrong?",
    "Two updates to the same row happen a millisecond apart. What guarantees they arrive at the warehouse in the right order?",
    "A new search-index consumer needs the full table plus everything since. How do you load current state without missing or double-applying changes that happen during the load?",
    "Someone adds a nullable column, then later changes a column's type. Which one can flow through transparently and which one can't, and what does the system do about it?",
    "A consumer falls a day behind and the source's transaction log has rotated. What's the failure, and how would you have prevented it?",
  ],
};
