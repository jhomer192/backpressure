import type { Problem } from "./types";

export const distributedTracing: Problem = {
  id: "distributed-tracing",
  title: "Design a distributed tracing system",
  blurb:
    "Follow one request across dozens of services: propagate context, sample intelligently under firehose volume, assemble scattered spans into a trace, and look it up by id in seconds.",
  prompt:
    "Design a distributed tracing system like Jaeger or Zipkin. When a request enters the platform it flows through dozens of services; the tracing system must capture the work each service does as spans, tie them together into a single trace for that request, and let an engineer pull up a full trace by its id to see the end-to-end timeline and where latency went. The catch is volume: at full fidelity you'd generate far more trace data than you could afford to store, so you have to sample intelligently while still catching the traces that matter (errors, slow requests). Tell me how context propagates across services, how spans are collected, how you sample under high volume, how a trace is assembled from spans arriving separately, and how lookup by trace id works.",
  requirements: [
    "Propagate a trace/span context across service hops so all work for one request shares a trace id",
    "Collect spans from every service with minimal overhead on the traced application",
    "Sample under high volume to control cost, while still capturing errors and slow/outlier traces",
    "Assemble spans (which arrive independently, out of order) into a complete trace",
    "Look up a full trace by trace id in seconds; support basic filtering (service, latency, error)",
    "Bound storage cost with retention/tiering; recent traces hot, older ones cheaper or gone",
  ],
  scale:
    "~10M spans/sec generated at peak across thousands of services; a single trace may span 50+ services; engineers query recent traces interactively (seconds); raw full-fidelity data is far too expensive to keep, so only a sampled fraction is retained",
  referenceArchitecture:
    "The dominant force is volume versus value: 10M spans/sec at full fidelity is unaffordable to store, yet the traces that matter (errors, tail latency) are rare, so intelligent sampling is the heart of the design. Context propagation: each entry request gets a trace id; every service passes trace id + parent span id downstream via request headers (in-band), and emits its own spans referencing the parent — this is what lets scattered spans be stitched into a tree. Collection must be near-zero overhead on the app: services emit spans to a local agent/sidecar asynchronously (fire-and-forget, buffered) so tracing never blocks or slows the request being traced; agents batch and forward to a collection tier. Sampling has two regimes and the candidate should distinguish them. Head-based sampling decides at the trace's start (keep 1 in N) — cheap and simple but blind, so it drops most errors and slow traces because they're rare. Tail-based sampling buffers a trace's spans until it completes, then decides based on the whole trace (keep it if any span errored or total latency exceeded a threshold, plus a baseline random sample) — this catches the valuable traces at the cost of buffering spans in the collection tier until the trace finishes. A strong answer picks tail-based (or a hybrid) and reasons about the buffering/late-span cost. Assembly: spans for one trace arrive independently and out of order from many services; the system groups them by trace id (buffer within a time window, then flush the assembled trace), tolerating late/missing spans rather than assuming all arrive. Storage/query: keep the sampled traces in a store indexed by trace id for point lookup, with secondary indexes on service/latency/error/time for filtering; the workload is high write of retained spans plus interactive point-and-filter reads, so a store that ingests fast and indexes by trace id (a wide-column or search-backed store) fits. Retention/tiering bounds cost: recent traces hot and queryable, older ones down-sampled, moved to cheap storage, or expired. Capacity: because only a sampled fraction is stored, storage sizing keys off the sample rate, not the 10M/sec raw firehose; the collection/buffering tier, not the store, absorbs the raw volume. Equally valid: OpenTelemetry-based collection into Jaeger/Tempo/Zipkin, head-sampling for simplicity where cost allows, or a hybrid — the properties (in-band context propagation, non-blocking collection, value-aware sampling, tolerant assembly, id-indexed fast lookup, tiered retention) are what matter.",
  rubric: [
    {
      key: "sampling",
      title: "Sampling strategy under volume",
      weight: 30,
      criteria:
        "Sampling controls cost while still capturing the traces that matter (errors, tail latency), so the candidate distinguishes deciding at trace start versus after a trace completes and understands why a naive fixed-rate decision at the start drops most of the valuable rare traces. They pick a coherent strategy and name its cost (e.g. buffering whole traces to decide). Separates a great answer: recognizing the interesting traces are rare and uniform random sampling is therefore blind.",
    },
    {
      key: "assembly",
      title: "Span collection & trace assembly",
      weight: 25,
      criteria:
        "Context is propagated in-band so all spans share a trace id, spans are emitted without blocking or slowing the traced application, and the system reassembles spans that arrive independently and out of order into one trace — tolerating late or missing spans rather than assuming completeness. The candidate reasons about the buffering window and what happens to a span that shows up after the trace was flushed.",
    },
    {
      key: "storage-query",
      title: "Storage, indexing & lookup by id",
      weight: 25,
      criteria:
        "Retained traces are stored so a lookup by trace id returns in seconds, with indexing that also supports filtering by service/latency/error/time. The candidate sizes storage off the retained (sampled) volume rather than the raw firehose, and picks a store suited to fast ingest plus point-and-filter reads. Reasons about the write-heavy ingest versus interactive read pattern instead of assuming a general-purpose database copes.",
    },
    {
      key: "overhead-retention",
      title: "Low overhead & retention/tiering",
      weight: 20,
      criteria:
        "Tracing adds minimal overhead to the application (async, buffered, fire-and-forget emission) and cost is bounded over time by retention/tiering — recent traces hot, older ones down-sampled, cheapened, or expired. The candidate treats 'never slow the thing being traced' as a hard constraint and has a concrete story for keeping storage growth finite as data ages.",
    },
  ],
  seniorAdditions: [
    "Tail-based sampling that buffers a trace until completion and keeps it on error/latency, with a baseline random sample for a representative view of healthy traffic",
    "Adaptive/rate-limited sampling per service so a chatty service can't blow the budget and a low-traffic one still gets represented",
    "A collection tier that absorbs the raw firehose and shields the store, with backpressure/drop policy under overload that sheds low-value spans first",
    "Trace-level aggregation (service dependency graph, latency percentiles per service) derived off the span stream, not by scanning stored traces",
    "Handling clock skew across services when building the timeline, and marking incomplete traces where spans were dropped or sampled away mid-trace",
  ],
  followUps: [
    "You sample 1 in 1000 traces uniformly. An engineer needs the trace for a request that errored. What are the odds you kept it, and how do you fix that?",
    "Spans for one trace arrive from 50 services over several seconds, out of order. How do you know the trace is complete, and what if one never arrives?",
    "If tracing every request, what does it cost the application being traced, and how do you keep that near zero?",
    "An engineer pastes a trace id and wants the full timeline in under a second. What makes that lookup fast?",
    "Storage is filling up. Which traces do you keep, which do you drop, and how does that change as data ages?",
  ],
};
