import type { Problem } from "./types";

export const imageProcessingPipeline: Problem = {
  id: "image-processing-pipeline",
  title: "Design an async media processing pipeline",
  blurb:
    "Absorb a firehose of uploads and transform each exactly once, surviving worker crashes and queue backlogs without losing or duplicating work.",
  prompt:
    "Users upload images to your product — profile photos, listing photos, whatever. For each upload you need to generate several derived outputs: thumbnails at a few sizes, a re-encoded web-optimized version, maybe extract metadata or run moderation. The transforms are CPU-heavy and take seconds each, so you can't do them inline on the upload request. Design the system that ingests uploads and produces the derived assets. It has to keep working when a transcode worker dies mid-job, when the upload rate spikes far above what the worker fleet can chew through, and paying customers' images should not sit behind a backlog of free-tier work.",
  requirements: [
    "Accept an upload and return quickly, before transforms finish",
    "Produce a defined set of derived outputs per source image",
    "Never lose an upload's work if a worker crashes mid-transform",
    "Don't produce duplicate or corrupt outputs when work is retried",
    "Keep paying customers' jobs ahead of free-tier work under load",
  ],
  scale:
    "Millions of images/hour (low thousands/sec sustained, with multi-x spikes); each transform is CPU-bound and takes ~1-10s; source objects up to tens of MB",
  referenceArchitecture:
    "The ingest service accepts the upload, writes the raw bytes to durable object storage, records a job row (status = pending), and enqueues a job message — then returns. The heavy work happens off a durable queue (or partitioned log) consumed by an autoscaling worker fleet; each worker pulls a job, reads the source from object storage, produces the derivatives, writes them to object storage under deterministic keys, and marks the job done. Durability is the point of the queue: a message is only acknowledged after the outputs are committed, so if a worker crashes before ack the message becomes visible again and another worker retries — at-least-once delivery. Because retries happen, effects must be idempotent: writing outputs to content-addressed or deterministic keys (jobId/size) means a re-run overwrites-in-place rather than creating duplicates, and a job-status check (compare-and-set to 'done') prevents duplicate downstream events. Poison messages (an image that always fails) are bounded by a max-retry count then routed to a dead-letter queue for inspection instead of looping forever. Backpressure falls out of the queue: when arrival outruns the fleet, depth grows, and the fleet autoscales on queue depth/age; if it still can't keep up the queue absorbs the burst (bounded by retention) and the design degrades to 'derivatives are delayed' rather than 'uploads fail' — or sheds/limits ingest for the lowest tier. Priority is a separate queue (or priority lanes) for paid vs free so a free-tier flood can't starve paying work, with care that free work still makes some progress. Capacity: thousands of jobs/sec × several seconds each ⇒ thousands of concurrent worker-cores, so the fleet is sized by (arrival rate × mean job seconds) and spikes are eaten by the queue, not by over-provisioning. Equally valid alternatives: a competing-consumers queue vs a partitioned log with consumer groups; per-tier separate queues vs a single queue with a priority field; and a workflow/orchestrator for multi-step transforms vs a flat single-stage worker.",
  rubric: [
    {
      key: "decoupling-durability",
      title: "Decoupling & durability",
      weight: 25,
      criteria:
        "Ingest is decoupled from processing and returns before transforms run, and accepted work is durably recorded — the source bytes persisted and the job durably registered by any mechanism (a queue, a partitioned log, or a durable job table with a poller) — so nothing depends on a worker being alive at accept time. A great answer is explicit about the acknowledgement boundary — work is only marked consumed/done after outputs are committed, never before — so an accepted upload is never silently dropped even if the worker dies mid-transform.",
    },
    {
      key: "idempotency",
      title: "Idempotency of effects",
      weight: 30,
      criteria:
        "Because work is retried, reprocessing the same job must not create duplicate, partial, or conflicting outputs or fire a downstream event twice — achieved by any mechanism (deterministic/content-addressed output keys, compare-and-set on job state, dedup). A great answer reasons about the specific double-effect windows (crash after writing outputs but before ack, two workers on the same message) and closes them.",
    },
    {
      key: "failure-retries",
      title: "Failure handling & retries",
      weight: 20,
      criteria:
        "A crashed or timed-out worker's job is redelivered and eventually completed, retries are bounded (backoff + max attempts), and a permanently-failing 'poison' image is quarantined (e.g. dead-letter) instead of blocking the pipeline or looping forever. A great answer separates transient failures from permanent ones and treats them differently.",
    },
    {
      key: "backpressure-priority",
      title: "Backpressure & priority",
      weight: 25,
      criteria:
        "When arrival outruns processing the system degrades sanely — the buffer absorbs the burst and the fleet scales on backlog signal (depth/age), with a defined behavior when even that saturates (delay, shed lowest tier) rather than failing uploads or falling over. Priority is enforced so paid work stays ahead of a free-tier flood without permanently starving free work. A great answer sizes the fleet from arrival-rate × job-duration and knows what the queue's retention buys them.",
    },
  ],
  seniorAdditions: [
    "Separating the worker's visibility-timeout / lease from the actual job duration so long transforms aren't redelivered while still running (heartbeat/lease extension)",
    "A job-state machine (pending→processing→done/failed) as the reconciliation source of truth, so a lost queue message can be re-driven from durable state",
    "Cost/throughput awareness: spot/preemptible workers for the bulk, plus checkpointing or small-enough jobs so preemption is cheap",
    "Fairness within a tier (per-customer quotas) so a single customer's bulk import doesn't monopolize even the paid lane",
    "Verifying and sandboxing untrusted input (decompression bombs, malformed images) so one hostile upload can't crash or pin a worker",
  ],
  followUps: [
    "A worker pulls a job, finishes writing all the thumbnails, then crashes before acknowledging the message. What happens next, and why doesn't the user get duplicate outputs?",
    "The upload rate suddenly goes 5x for an hour. Walk me through what the system does minute by minute — and what the user experiences.",
    "One specific image crashes every worker that touches it. How do you keep that from taking down your throughput?",
    "How long can a job legitimately run before you decide the worker is dead, and what breaks if you get that number wrong in either direction?",
    "Free-tier uploads suddenly flood in. Show me exactly where in the design a paying customer's photo still gets processed promptly.",
  ],
};
