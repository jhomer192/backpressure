import type { Problem } from "./types";

export const webhookDelivery: Problem = {
  id: "webhook-delivery",
  title: "Design a webhook delivery system",
  blurb:
    "Delivering events to endpoints you don't control — where retries, ordering, and one slow customer taking down everyone else are the whole problem.",
  prompt:
    "Design the system that delivers webhooks: when something happens in your platform (a payment succeeds, a job finishes), you POST an event to a URL the customer configured. The endpoints are outside your control — they go down, they're slow, they return errors, they're occasionally malicious. You must deliver every event at least once, retry failures sensibly, let customers verify the payload really came from you, and make sure one broken customer endpoint doesn't degrade delivery for everyone else. Design the delivery pipeline, the retry policy, ordering guarantees, and how you handle endpoints that never recover.",
  requirements: [
    "Deliver each event to the customer's configured endpoint at least once",
    "Retry failed deliveries with backoff; a customer being down for a while shouldn't lose their events",
    "Let customers verify a payload's authenticity and reject replays",
    "Offer a defined ordering guarantee (or explicitly state there is none) per destination",
    "Isolate destinations: a slow or failing endpoint must not stall delivery to healthy ones",
    "Handle endpoints that stay broken — stop hammering them and surface the failure",
  ],
  scale:
    "Tens of thousands of customer endpoints; peaks of ~50k events/sec to deliver; endpoint latency ranges from 50ms to multi-second timeouts; some endpoints stay down for hours; events must survive our own crashes until delivered or exhausted.",
  referenceArchitecture:
    "An event produced anywhere in the platform is first durably persisted (an outbox/write to a durable log or store) so a delivery attempt is never the only copy — this is what makes at-least-once possible across our own crashes. A dispatcher pulls pending deliveries and POSTs to the destination with a tight timeout; the outcome (2xx = success, else failure) drives a retry state machine. Retries use exponential backoff with jitter and a bounded schedule (e.g. seconds → minutes → hours over a day or two); each event carries a stable id and is signed (HMAC over the body with the customer's secret, plus a timestamp) so the customer can verify authenticity and reject replays outside a time window. Because endpoints are untrusted and wildly varying in health, the core design problem is isolation: work is partitioned per destination (a queue/lane or key per endpoint) so a slow endpoint backs up only its own lane, and concurrency is bounded per destination — one customer can't consume the whole worker pool (head-of-line blocking / noisy-neighbor). Ordering is scoped honestly: at-least-once with retries means you cannot promise global order cheaply; per-destination ordering can be offered by serializing a destination's lane and not advancing past a failing event (at the cost of throughput and head-of-line blocking on that lane), or you offer no ordering and tell customers to reconcile by event id + timestamp. Endpoints that keep failing trip a circuit breaker: after N consecutive failures the destination is marked unhealthy, deliveries are held/slowed rather than retried aggressively, and once the retry budget is exhausted the event goes to a dead-letter store with the failure recorded and surfaced (dashboard, alert, manual replay). Delivery must be idempotent from the customer's side — we send a unique event id and Delivery-Attempt header so a duplicate (from a retry after a response we never saw) is dedupable. Capacity: 50k/sec is handled by many stateless dispatch workers pulling from partitioned queues; the hard part isn't raw throughput but tail behavior — a few thousand slow endpoints must not consume the concurrency budget of the healthy majority. Equally valid: push workers vs. a scheduled/timer-wheel poller for retries, per-endpoint queues vs. a shared queue with per-destination concurrency limiting, and SSE/pull-based event APIs as an alternative delivery model for customers who prefer to fetch.",
  rubric: [
    {
      key: "delivery-retries",
      title: "At-least-once delivery & retry policy",
      weight: 30,
      criteria:
        "Persists the event durably before/independently of the attempt so nothing is lost if a delivery worker crashes, and retries failures on a bounded backoff schedule with jitter rather than immediately or forever. The candidate states the delivery guarantee precisely (at-least-once, with duplicates possible on retry) and reasons about when to give up. Strong answers make the guarantee real end-to-end: a customer down for an hour still gets their events when they recover.",
    },
    {
      key: "isolation",
      title: "Destination isolation & noisy-neighbor control",
      weight: 30,
      criteria:
        "Recognizes that endpoints are untrusted and heterogeneous, and prevents one slow/failing destination from degrading delivery to healthy ones — by partitioning work per destination and bounding per-destination concurrency so no single customer monopolizes the worker pool. Candidate reasons explicitly about head-of-line blocking and tail latency, and shows their scheme holds when thousands of endpoints are slow at once. This is the dimension that separates a real design from a naive shared queue.",
    },
    {
      key: "security-idempotency",
      title: "Payload authenticity & consumer-side idempotency",
      weight: 20,
      criteria:
        "Gives customers a way to verify a payload genuinely came from us and wasn't replayed — a signature over the body plus a timestamp/nonce with a validity window — and equips them to dedupe the duplicates that at-least-once inevitably produces via a stable per-event id. Candidate connects the retry model to why idempotency on the receiver matters rather than treating signing and delivery as unrelated.",
    },
    {
      key: "ordering-poison",
      title: "Ordering guarantees & poison handling",
      weight: 20,
      criteria:
        "Takes an explicit, defensible stance on ordering — either no ordering (reconcile by id/timestamp) or per-destination ordering with the throughput/head-of-line cost named — rather than silently assuming order. Handles endpoints that never recover: a circuit breaker to stop hammering them and a dead-letter path that records the failure and allows inspection/replay instead of dropping events or retrying forever.",
    },
  ],
  seniorAdditions: [
    "An adaptive/circuit-breaking backoff that reads endpoint health so a recovered endpoint drains its backlog fast while a dead one is barely probed",
    "Secret rotation for signing keys with an overlap window so customers can roll without dropped verifications",
    "Per-customer rate limiting and payload-size caps to defend the delivery fleet from a hostile or misconfigured endpoint",
    "A customer-facing replay / event-log API so integrators can re-fetch or re-drive missed events rather than filing a support ticket",
    "SSRF and abuse protection on the outbound request (blocking internal IP ranges, following-redirect limits) since we're POSTing to arbitrary URLs",
  ],
  followUps: [
    "A customer endpoint accepts our POST, processes it, then times out before returning 200. We retry. What happens on their side, and whose job is it to fix?",
    "One customer's endpoint takes 10s per request and they receive 30% of all events. Walk me through why healthy customers do or don't notice.",
    "A customer insists events must arrive in order. What exactly can you promise, and what does it cost?",
    "How does a customer know a webhook is really from you and not an attacker who guessed the URL?",
    "An endpoint has been returning 500 for six hours. What is happening to its events right now, and when do you stop trying?",
  ],
};
