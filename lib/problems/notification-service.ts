import type { Problem } from "./types";

export const notificationService: Problem = {
  id: "notification-service",
  title: "Design a notification service",
  blurb:
    "Fan one event across push/email/SMS without double-sending or violating an opt-out.",
  prompt:
    "Design a service that other teams at the company call to send notifications to users. A single API call — say 'order shipped' for user 123 — might turn into a push notification, an email, and an in-app message, depending on that user's preferences. Users can opt out of whole categories or specific channels, and legally we must honor that. The same event might be submitted twice and the user must not be notified twice. Some users shouldn't be blasted with 50 notifications a minute. Downstream providers — APNs, an email vendor, an SMS gateway — fail and rate-limit us constantly, and we still have to deliver. Notifications are rendered from templates with per-user data. Design it.",
  requirements: [
    "Accept a notification request and fan it out across the right channels (push, email, SMS, in-app) per user preferences",
    "Honor per-user opt-outs by category and channel; never deliver something a user opted out of",
    "Deduplicate: the same logical notification submitted more than once results in at most one delivery per channel",
    "Retry failed deliveries with backoff across flaky, rate-limiting providers",
    "Render channel-specific content from templates and enforce per-user rate limits",
    "Constraint: billions/day with strict opt-out correctness and no duplicate sends",
  ],
  scale:
    "billions of notifications/day (~tens of thousands/sec avg, large bursts on marketing sends), millions of preference lookups/sec",
  referenceArchitecture:
    "A thin ingestion API validates each request, attaches a caller-supplied or derived idempotency key, and enqueues it onto a durable queue/stream — decoupling submission from delivery so provider slowness never backs up callers. A processing pipeline moves each notification through stages: resolve the user's preferences/opt-outs from a preference store fronted by a cache (it's read on every send and is legally binding), dropping channels the user disabled; a dedup check against the idempotency key in a fast store (e.g. Redis) with a TTL collapses re-submissions to one delivery per channel; a per-user rate limiter (token bucket keyed by user) sheds or defers excess; then template rendering produces channel-specific payloads. Delivery is per-channel: dispatch workers pull from per-channel queues and call provider adapters (APNs/FCM, email vendor, SMS gateway) that normalize each provider's quirks. Failures retry with exponential backoff + jitter; permanent failures and exhausted retries go to a dead-letter queue for inspection; per-provider throttles and circuit breakers keep one sick provider from stalling the rest. Delivery is inherently at-least-once — the idempotency/dedup layer is what makes the user-visible result effectively once. Capacity: billions/day ≈ low-tens-of-thousands/sec sustained with big marketing spikes, so every stage scales horizontally and the queue absorbs bursts. Equally valid: a workflow-orchestration engine (e.g. Temporal) modeling each notification as a durable workflow with built-in retries instead of hand-rolled queues, and isolating high-priority transactional sends from bulk marketing on separate lanes.",
  rubric: [
    {
      key: "delivery-reliability",
      title: "Delivery reliability",
      weight: 30,
      criteria:
        "Delivery survives flaky, rate-limiting, and down providers: retries use backoff (with jitter), exhausted or permanent failures are isolated (e.g. dead-letter) rather than lost or retried forever, and one bad provider doesn't stall the others. The candidate is explicit that delivery is at-least-once and reasons about the failure mode of each guarantee.",
    },
    {
      key: "preferences-dedup",
      title: "Preferences & dedup correctness",
      weight: 25,
      criteria:
        "Opt-outs/preferences are enforced as a hard correctness property — an opted-out user is never delivered to, even under retries — and duplicate submissions of the same logical notification collapse to at most one delivery per channel (e.g. via idempotency keys). The candidate treats both as correctness invariants, not best-effort, and recognizes the dedup record must outlive a worker crash/retry and be checked-then-marked atomically, or the 'at most once per channel' guarantee leaks under concurrency.",
    },
    {
      key: "pipeline-decoupling",
      title: "Pipeline & decoupling",
      weight: 25,
      criteria:
        "Submission is decoupled from delivery so downstream slowness never backs up callers, and fanout is staged (preference → dedup → render → per-channel dispatch) so channels and providers fail and scale independently. The candidate can justify where the queues and back-pressure sit and why.",
    },
    {
      key: "rate-render",
      title: "Rate limiting & rendering",
      weight: 20,
      criteria:
        "Per-user rate limiting actually bounds how much any one user receives (e.g. a token-bucket-style limiter in a fast shared store), and template rendering is separated from raw content/data. The candidate distinguishes per-user limits from per-provider throttles and handles the marketing-burst versus transactional case.",
    },
  ],
  seniorAdditions: [
    "Separate priority lanes so a bulk marketing blast can't delay transactional alerts like 2FA or security notices",
    "Deliberate dedup-window sizing and a clear answer for a legitimate re-send that arrives after the window",
    "Digest/batching to collapse many notifications into one, respecting both rate limits and user sanity",
    "Health-based provider failover (e.g. secondary SMS gateway) with circuit breakers rather than blind retries",
    "An auditable log of what was sent or suppressed and why, for compliance and debugging delivery complaints",
  ],
  followUps: [
    "The same 'order shipped' event is submitted three times in 200ms. Walk me through why the user gets one push.",
    "The email provider starts 500ing on 20% of requests. What does your system do, and what does the user see?",
    "A user opted out of marketing but not transactional. How is that enforced, and where could it leak?",
    "A marketing team schedules 50M notifications at 9:00am sharp. What protects your transactional traffic?",
    "How do you rate-limit per user without a hot key when one user is targeted by many services at once?",
  ],
};
