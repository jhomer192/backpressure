import type { Problem } from "./types";

export const taskScheduler: Problem = {
  id: "task-scheduler",
  title: "Design a distributed task/job scheduler",
  blurb:
    "Fire millions of jobs at their due time, survive a worker dying mid-run, and never silently drop or double-charge.",
  prompt:
    "Design a service where other teams register jobs to run in the future: some are one-off (\"send this email in 20 minutes\"), some are recurring on a cron schedule (\"reconcile balances every night at 2am\"). The service is responsible for firing each job close to its scheduled time and running it to completion, even when the machines doing the work crash. Job handlers can do anything — charge a card, call a third party, kick off a batch. Walk me through how jobs get stored, how they get picked up at the right moment, and what happens when things fail.",
  requirements: [
    "Register both delayed one-off jobs and recurring cron-style jobs",
    "Fire each job close to its scheduled time (seconds, not minutes, of skew)",
    "Retry failed jobs with backoff, and keep running despite worker crashes",
    "A worker can die in the middle of executing a job — the job must still complete without being lost",
    "Handlers have side effects, so the execution guarantee (at-least-once vs exactly-once) must be explicit and defensible",
  ],
  scale:
    "~10M jobs scheduled per day, tens of millions live/pending at any moment, bursty (cron jobs cluster on the hour and at midnight); individual jobs run from milliseconds to several minutes",
  referenceArchitecture:
    "Jobs are persisted in a durable store keyed so that 'what is due in the next window' is a cheap indexed range read, not a full scan — e.g. a table/collection indexed on next_run_time, or time-bucketed queues. A dispatcher/poller wakes on a short interval, claims the slice of jobs whose time has arrived, and hands them to a worker pool via a queue. Execution is at-least-once: a worker leases a job (visibility-timeout / lease with a deadline), heartbeats while running, and only marks it done on success; if the worker dies, the lease expires and another worker re-claims it. Because handlers have side effects, 'exactly-once' is delivered as at-least-once + idempotency (dedupe key / idempotency token the handler honors), not as a magic guarantee. Failures retry with exponential backoff + jitter and a max-attempts cap, after which the job goes to a dead-letter store for inspection. Recurring jobs compute their next fire time on completion (or up front) and re-insert; the scheduler must decide missed-tick policy (skip vs catch-up) when it was down. Capacity: 10M/day is only ~120 dispatches/sec average but midnight cron clustering can spike orders of magnitude higher, so the due-index read and the worker pool must absorb bursts without falling behind. Equally valid: a durable log/stream (e.g. Kafka) with time-bucketed topics or a delay queue; a timing-wheel in memory backed by a durable store; or a managed queue with per-message delay for the one-offs. The hard parts are near-time dispatch at scale without scanning, and correctness when a worker vanishes mid-job.",
  rubric: [
    {
      key: "due-selection",
      title: "Due-job selection & dispatch at scale",
      weight: 25,
      criteria:
        "Finding which jobs are due 'now' among tens of millions is an indexed/bucketed lookup, not a scan of all jobs — and the design stays near-time (seconds of skew) under the midnight cron burst rather than falling minutes behind. The candidate reasons about dispatcher polling interval vs. skew, and about how multiple dispatchers claim disjoint work atomically (a conditional/compare-and-set update, partitioning, or leasing) so no due job is run twice or silently dropped.",
    },
    {
      key: "execution-semantics",
      title: "Execution semantics & crash recovery",
      weight: 35,
      criteria:
        "The at-least-once vs exactly-once choice is explicit and defended for side-effecting handlers: a job survives a worker dying mid-run (e.g. a lease/visibility-timeout with heartbeats, so an abandoned job is re-claimed rather than lost), and 'exactly-once' is honestly delivered as at-least-once plus idempotency the handler enforces — not asserted as free. Separates a great answer: acknowledges the unavoidable duplicate-execution window and how the handler is made safe against it.",
    },
    {
      key: "recurring-correctness",
      title: "Recurring vs one-off correctness",
      weight: 20,
      criteria:
        "Recurring and one-off jobs are modeled coherently, and the candidate has a defensible policy for the hard recurring cases: computing the next fire time without drift, and what happens to ticks missed while the scheduler was down (skip vs catch-up), without double-firing or silently skipping a run.",
    },
    {
      key: "reliability-ops",
      title: "Retries, isolation & operability",
      weight: 20,
      criteria:
        "Retries use backoff with jitter and a bounded attempt count, with a dead-letter path for poison jobs instead of infinite loops. The design contains blast radius: a slow/failing handler or a single greedy tenant does not starve everyone else's jobs, and there is a way to see/inspect stuck work.",
    },
  ],
  seniorAdditions: [
    "Idempotency keys threaded end-to-end so the at-least-once duplicate window is provably safe, not just acknowledged",
    "Per-tenant fairness/quotas and isolated worker pools so one team's backlog can't starve another's due jobs",
    "Backpressure when the worker pool saturates during a cron thundering-herd, with jitter to de-correlate the midnight spike",
    "A dead-letter queue plus replay tooling, and alerting on dispatch lag (jobs firing late) as the key SLO",
    "Decoupling long-running jobs from the lease (checkpointing or handing off to a workflow engine) so a 5-minute job doesn't flap its lease",
  ],
  followUps: [
    "A worker leases a job, charges a card, then crashes before marking it done. Walk me through exactly what happens next and whether the card gets charged twice.",
    "It's 00:00:00 and 2 million cron jobs are all due this second. What falls over, and how does the design degrade?",
    "The scheduler cluster was down from 1:55 to 2:10 and a 2:00 nightly job was missed. Does it run? How do you decide, and who decides?",
    "How do you prevent two dispatchers from claiming and running the same due job?",
    "A handler routinely takes 8 minutes but your lease/visibility timeout is 60 seconds. What goes wrong, and how do you fix it?",
  ],
};
