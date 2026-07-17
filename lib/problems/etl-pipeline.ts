import type { Problem } from "./types";

export const etlPipeline: Problem = {
  id: "etl-pipeline",
  title: "Design an ETL / data pipeline platform",
  blurb:
    "Turning a tangle of dependent data jobs into a scheduled, observable DAG — one that can be rerun over history and reprocessed after a bug without double-counting.",
  prompt:
    "Design the platform that runs a company's data pipelines: hundreds of jobs that pull from source systems, transform data, and write outputs that downstream jobs and dashboards depend on. Jobs have dependencies on each other, run on schedules and in response to arriving data, and mix long batch jobs with continuous streaming transforms. When a job's logic has a bug or a source arrives late, operators need to rerun it over a range of past dates and have the corrected outputs replace the bad ones — without producing duplicates or corrupting whatever ran downstream.",
  requirements: [
    "Schedule and run many interdependent jobs, respecting dependencies (a job runs only after its inputs are ready)",
    "Support both scheduled batch runs and event-/data-triggered runs, and coexist with streaming transforms",
    "Backfill: rerun a job (and its dependents) over an arbitrary range of past partitions/dates",
    "Reprocess safely after a bug fix so corrected outputs replace bad ones without duplicates or double-counting",
    "Give operators visibility into what ran, what failed, and why, and retry/resume without redoing everything",
  ],
  scale:
    "Hundreds to low-thousands of jobs, tens of thousands of task runs per day, dependency graphs many layers deep, data partitioned by day/hour, and backfills that can span months of history",
  referenceArchitecture:
    "The core abstraction is a dependency graph (DAG) of tasks plus a scheduler/orchestrator that decides what is runnable and dispatches it. Each task declares its inputs and outputs, and the orchestrator runs a task only once its upstream dependencies for that data partition have succeeded — so ordering falls out of the graph rather than being hand-wired with sleeps. Triggering is two-fold: time-based schedules (this table refreshes hourly) and data/event availability (run when the partition lands, or when an upstream signals completion), and the same graph can drive streaming transforms alongside batch. The unit of work should be a (task, partition) pair — e.g. 'transform orders for 2026-07-15' — not just 'the orders task', because partitioning the work by data window is what makes backfills and reprocessing tractable: to backfill, you enumerate the target partitions and run the graph for each; to reprocess after a bug fix, you re-run the same partitions and their downstream dependents. The non-negotiable property for safe rerun is idempotency: re-running a (task, partition) must produce the same result as running it once and must REPLACE, not append, its prior output — typically via partition-overwrite / atomic swap of that partition, insert-overwrite, or output addressed by (job-version, partition) so a rerun cleanly supersedes the old output. Without that, every backfill double-counts. State and observability are first-class: the orchestrator persists per-run state (queued/running/succeeded/failed), captures logs and metrics, and supports retries with backoff, resuming a failed graph from the failed task rather than from the top, and alerting on failures and on SLA/lateness. Workers execute tasks (often on a distributed compute layer — Spark/warehouse SQL/containers); the orchestrator itself just schedules, tracks state, and enforces dependencies, so it stays lightweight while heavy compute scales separately. Late/out-of-order source data is handled by re-triggering the affected partitions. Capacity: tens of thousands of task-runs/day is modest for the scheduler; the hard parts are correctness (dependencies honored, reruns idempotent), and blast-radius control on backfills (a months-long backfill of a widely-depended-on table can trigger a huge fan-out of downstream reruns and must be throttled/prioritized against normal daily runs). Equally valid: a general orchestrator (Airflow/Dagster/Prefect-style) vs an asset/data-aware framework vs streaming-first (Flink/Kafka Streams) for the continuous parts; the non-negotiables are explicit dependency-driven scheduling, partitioned units of work, idempotent overwrite-on-rerun, and run-level state/observability with resumable retries.",
  rubric: [
    {
      key: "dependency-orchestration",
      title: "Dependency-aware scheduling (DAG)",
      weight: 25,
      criteria:
        "Jobs are modeled as a dependency graph and a task runs only when its inputs for that data window are ready, driven by both time schedules and data/event availability — not hardcoded ordering or fixed sleeps. Candidate can explain how the graph propagates: when an upstream reruns, its dependents become stale and need rerunning.",
    },
    {
      key: "idempotent-reprocessing",
      title: "Idempotent reprocessing & no double-counting",
      weight: 30,
      criteria:
        "Re-running a unit of work replaces its prior output rather than appending, so backfills and post-bug reprocessing don't duplicate or double-count — via partition overwrite / atomic swap / version-addressed output or equivalent. Candidate identifies non-idempotent append as the central hazard and can say what breaks without this property.",
    },
    {
      key: "backfill-partitioning",
      title: "Partitioned work & backfills",
      weight: 25,
      criteria:
        "Work is partitioned by data window (per-date/per-hour), so a job can be rerun over an arbitrary historical range and only the affected partitions and their downstream dependents are recomputed. Candidate reasons about blast radius — a backfill of a widely-used table fans out to many downstream reruns — and how to throttle/prioritize it against normal runs.",
    },
    {
      key: "state-observability",
      title: "Run state, retries & observability",
      weight: 20,
      criteria:
        "Per-run state is persisted (queued/running/succeeded/failed) with logs and metrics, failures retry with backoff and resume from the failed task rather than the top, and operators can see what ran, what failed, and why, with alerting on failures and lateness/SLA. Candidate separates the lightweight orchestrator from the heavy distributed compute that executes tasks.",
    },
  ],
  seniorAdditions: [
    "Data-quality gates / validation checks between stages that fail a run before bad data propagates downstream, plus schema-change detection at sources",
    "Lineage tracking so a bad output can be traced to its inputs and the exact set of downstream partitions needing reprocessing is computed automatically",
    "SLA/freshness monitoring with lateness alerting, and priority/queue separation so backfills never starve time-critical daily pipelines",
    "Exactly-once-ish semantics at the batch/stream boundary (checkpointing, watermarks) and a coherent story for late-arriving data in windowed aggregates",
    "Deterministic, versioned transforms (pinned code + config per run) so a rerun of an old partition reproduces what that partition's logic should have produced, not today's logic",
  ],
  followUps: [
    "You find a bug in a transform that's been running for three weeks. Walk me through fixing the historical data without double-counting anything downstream.",
    "A source table for last Tuesday arrives two days late. What reruns, and how does the system know to rerun it?",
    "Your backfill of a core table triggers reruns of 400 downstream jobs and swamps the cluster. How do you keep daily pipelines on time while it runs?",
    "A task fails halfway through a 12-task graph. What happens on retry, and what must be true about that task for the retry to be safe?",
    "Two runs of the same job for the same date race against each other. What prevents them from corrupting the output?",
  ],
};
