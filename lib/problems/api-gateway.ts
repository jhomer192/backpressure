import type { Problem } from "./types";

export const apiGateway: Problem = {
  id: "api-gateway",
  title: "Design an API gateway",
  blurb:
    "One front door for hundreds of backends: route, authenticate, rate-limit per client, fan out and aggregate — and stay up when a backend falls over.",
  prompt:
    "Design an API gateway that sits in front of a large fleet of internal microservices and is the single entry point for all external client traffic. For every incoming request it must authenticate the caller, route to the right backend service, enforce per-client rate limits, and return the response — sometimes aggregating several backend calls into one response. It also has to protect the platform: if one backend gets slow or fails, the gateway must not let that take down unrelated traffic. Tell me how routing and auth work on the hot path, how rate limiting stays correct across many gateway instances, how you aggregate fan-out calls, and how the gateway stays resilient when backends misbehave.",
  requirements: [
    "Authenticate/authorize every request (token validation) before it reaches a backend",
    "Route requests to the correct backend service by path/host/rules, with dynamic config",
    "Enforce per-client rate limits/quotas, correct across a horizontally-scaled gateway fleet",
    "Aggregate/fan-out: compose several backend calls into one client response where needed",
    "Isolate failures: a slow or failing backend must not exhaust the gateway or harm other routes",
    "Add cross-cutting concerns (TLS termination, request/response transformation, observability)",
  ],
  scale:
    "~1M requests/sec across the fleet at peak, hundreds of backend services, tens of thousands of distinct API clients each with their own quota, p99 added latency budget of a few milliseconds",
  referenceArchitecture:
    "The gateway is a stateless, horizontally-scaled proxy fleet behind a load balancer, so the design goal is to keep per-request work tiny and shared state out of the hot path. Auth: validate credentials cheaply — prefer stateless, cryptographically verifiable tokens the gateway can check locally (verify a signature against cached public keys) over a network call to an auth service per request; cache the results of any unavoidable lookups (token introspection, permissions) with short TTLs. Routing is config-driven: a route table (path/host/header → backend) pushed to every instance and matched in-memory, updated dynamically without redeploy so backends can be added/shifted live. Rate limiting is the subtle part: limits are per-client but the fleet is many instances, so a purely local counter under-counts. The standard answer is a shared, fast counter store (a distributed counter / token bucket in a low-latency store) that all instances increment, accepting a small consistency/latency cost; or an approximate scheme where each instance enforces its share of the budget and reconciles, trading precision for zero hot-path network cost — the candidate should name the trade. Aggregation/fan-out: for composite endpoints the gateway issues parallel backend calls and merges results, with per-call timeouts and partial-response handling so one slow dependency doesn't stall the whole response. Resiliency is the property that separates a real gateway: per-backend timeouts, circuit breakers that trip when a backend's error/latency crosses a threshold (shedding load and failing fast instead of piling up connections), bulkheads/connection-pool isolation so one saturated backend can't consume all the gateway's threads/sockets, and load shedding when the gateway itself is overloaded. Capacity: 1M req/sec means every millisecond and every allocation on the hot path matters — local auth verification and in-memory routing keep p99 within budget; the rate-limit store is the one piece of shared state and must be sized and possibly sharded per client. Equally valid: an off-the-shelf gateway/proxy (Envoy, NGINX, Kong) configured for these behaviors — the properties (cheap local auth, dynamic in-memory routing, fleet-correct rate limiting, failure isolation) are what's being graded.",
  rubric: [
    {
      key: "resiliency",
      title: "Failure isolation & resiliency",
      weight: 30,
      criteria:
        "A slow or failing backend is contained: per-backend timeouts, circuit breaking / fail-fast, and connection-pool or thread isolation (bulkheads) so one bad dependency can't exhaust the gateway or harm unrelated routes. The candidate reasons about cascading failure and how the gateway sheds load when itself overloaded — treating isolation as the gateway's core job, not an add-on. Separates a great answer: naming the concrete failure mode (connection/thread pile-up) the isolation prevents.",
    },
    {
      key: "rate-limiting",
      title: "Fleet-correct rate limiting",
      weight: 25,
      criteria:
        "Per-client limits stay correct across a horizontally-scaled fleet, so the candidate confronts that per-instance local counters under-count and picks a coherent approach (shared/distributed counter, or approximate per-instance budgets with reconciliation) and states the consistency-vs-latency trade they're making. Handles hot clients and the cost of the shared state on a hot path. A weak answer rate-limits locally and never notices the fleet makes it wrong.",
    },
    {
      key: "routing-auth",
      title: "Hot-path routing & auth",
      weight: 25,
      criteria:
        "Auth is cheap on the hot path — local/cryptographic token verification or cached lookups rather than a network round-trip per request — and routing is dynamic, in-memory rule matching updatable without redeploy. The candidate keeps per-request work tiny to meet the latency budget and can justify why their auth choice holds at the request rate given. Awareness that the gateway adds latency to every call and must minimize it.",
    },
    {
      key: "aggregation",
      title: "Fan-out aggregation & composition",
      weight: 20,
      criteria:
        "Composite endpoints fan out to backends in parallel and merge results, with per-call timeouts and a defined partial-response/failure policy so one slow dependency doesn't stall or fail the whole response. The candidate reasons about where aggregation belongs and what the client sees when one of N calls fails, rather than serializing calls or failing the whole request on any single miss.",
    },
  ],
  seniorAdditions: [
    "Circuit breakers with half-open probing and per-backend outlier detection so a recovering backend is eased back in rather than hammered",
    "Adaptive concurrency / load shedding at the gateway itself (drop or queue low-priority traffic first) to protect the platform under overload",
    "Rate-limit state sharded/co-located by client key, with local token buckets refilled from a central source to avoid a per-request network hop",
    "Response caching for idempotent GETs and request coalescing to collapse duplicate in-flight backend calls",
    "A control plane that pushes route/config/limit changes to the fleet safely (versioned, staged) so a bad route change can't break all traffic at once",
  ],
  followUps: [
    "One backend service starts taking 5 seconds per call. What happens to requests for unrelated services, and what stops it from spreading?",
    "A client's limit is 1000 req/s. With 200 gateway instances, how do you enforce that without every request making a network call to a counter?",
    "An aggregation endpoint calls five services and one is down. What does the client get back, and who decides?",
    "How does the gateway validate a token a million times a second without melting the auth service?",
    "You need to shift 10% of a route's traffic to a new backend version. How does that change reach every gateway instance safely?",
  ],
};
