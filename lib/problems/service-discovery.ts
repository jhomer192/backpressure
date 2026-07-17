import type { Problem } from "./types";

export const serviceDiscovery: Problem = {
  id: "service-discovery",
  title: "Design a service discovery system",
  blurb:
    "Thousands of instances coming and going: keep a live registry, health-check aggressively, resolve callers to healthy load-aware endpoints, and propagate membership changes fast without flapping.",
  prompt:
    "Design a service discovery system for a large microservice platform. Service instances register themselves when they come up (and deregister or fail), and callers need to resolve a service name to a set of currently-healthy endpoints to send traffic to. The system must health-check instances and stop routing to unhealthy ones quickly, spread load sensibly across endpoints, and propagate membership changes (a new deploy, a crash, an autoscale event) to callers fast — without flapping traffic on transient blips. Tell me how the registry is stored and kept consistent, how health checking works at scale, how callers resolve endpoints, and how membership changes reach everyone.",
  requirements: [
    "Let instances register/deregister; maintain a live registry of service → healthy endpoints",
    "Health-check instances and remove unhealthy ones from rotation quickly",
    "Resolve a service name to healthy endpoints for callers, with load-aware selection",
    "Propagate membership changes (join/leave/fail) to all callers quickly",
    "Avoid flapping: transient blips shouldn't yank instances in and out of rotation",
    "Stay available and safe under partition — a discovery outage must not black-hole traffic",
  ],
  scale:
    "~100k service instances across thousands of distinct services, instances churn constantly (deploys/autoscale/crashes — thousands of membership changes/min), callers resolve endpoints on a hot path and expect sub-second awareness of a dead instance",
  referenceArchitecture:
    "Two hard problems: keeping an accurate live picture of a churning fleet, and getting that picture to callers fast without them paying a lookup per request. Registry: a strongly-consistent, replicated store holds the authoritative membership (service → instances, with metadata/health). Because it's the control plane for all traffic, it's a consensus-backed store (Raft/Paxos-style) sized for many small records and high read fan-out, not high write throughput. Registration: instances register on startup and hold their entry with a lease/TTL heartbeat — if heartbeats stop, the lease expires and the instance is evicted, which cleanly handles crashes that never send a graceful deregister. Health checking at 100k instances can't be one central prober hammering everyone: combine instance-reported heartbeats (liveness) with data-plane health signals (callers/load balancers report success/latency, and outlier detection ejects instances that are failing real requests) — active checks confirm, passive signals scale. Anti-flapping: require multiple consecutive failures before ejection and a cooldown/gradual re-admission before returning an instance to rotation, so a one-off timeout doesn't evict a healthy host and a recovering host isn't hammered. Resolution: callers don't hit the registry per request — they subscribe/watch (or short-poll a cache) and keep a local, continuously-updated set of healthy endpoints, choosing among them locally with a load-aware policy (least-connections / EWMA-latency / weighted round-robin) rather than naive round-robin. Propagation: a change (join/leave/fail) is pushed via watches/streaming to interested callers for sub-second convergence, with polling as a fallback; only callers of that service need the update, so fan-out is scoped by subscription. Fail-static availability is essential: if the discovery control plane is unreachable, callers keep using their last-known-good endpoint set rather than losing all routing — a discovery outage degrades freshness, never connectivity. Capacity: the load is read/watch fan-out (every caller watching its dependencies), so caching and scoped subscriptions dominate the design over write throughput. Equally valid: Consul/etcd/ZooKeeper-backed registries, a Eureka-style AP registry that favors availability over consistency, or a service-mesh control plane (xDS) pushing endpoints to sidecars — the properties (accurate leased membership, scalable health checking, local load-aware resolution, fast scoped propagation, fail-static) are what matter.",
  rubric: [
    {
      key: "health-flapping",
      title: "Health checking & flap resistance",
      weight: 30,
      criteria:
        "Unhealthy instances leave rotation quickly via a scheme that scales past a single central prober (leased heartbeats plus passive/data-plane signals or distributed checks), and transient blips don't cause flapping — the candidate builds in failure thresholds and gradual re-admission with a cooldown. Reasons explicitly about the tension between reacting fast to a real death and not evicting a healthy host on one timeout. Separates a great answer: distinguishing liveness from real-request health.",
    },
    {
      key: "propagation-availability",
      title: "Change propagation & fail-static availability",
      weight: 25,
      criteria:
        "Membership changes reach the callers that care within the required window via push/watch with polling fallback, scoped so only interested callers get an update rather than a fleet-wide broadcast. Crucially, when the discovery system is unavailable callers keep routing on last-known-good endpoints — an outage degrades freshness, never connectivity. The candidate treats fail-static as a hard requirement and can bound convergence/staleness.",
    },
    {
      key: "resolution-load",
      title: "Endpoint resolution & load-aware selection",
      weight: 25,
      criteria:
        "Callers resolve endpoints from a locally-cached, continuously-updated set rather than hitting the registry per request, and select among healthy endpoints with a load-aware policy instead of naive round-robin. The candidate justifies the local-caching decision from the read/watch fan-out and reasons about spreading load and avoiding hot instances. A weak answer does a registry lookup on every call.",
    },
    {
      key: "registry-consistency",
      title: "Registry storage & consistency model",
      weight: 20,
      criteria:
        "An appropriate authoritative store for membership with a chosen consistency model, using leases/TTLs so crashed instances self-evict without a graceful deregister, sized for many small records and high read fan-out. The candidate confronts the CAP trade — whether to favor consistency or availability for the registry — and what a stale or partitioned registry means for traffic, rather than assuming a perfect single source of truth.",
    },
  ],
  seniorAdditions: [
    "Lease/TTL heartbeats so a hard crash self-evicts, paired with graceful deregister on clean shutdown to drain in-flight traffic",
    "Passive health via data-plane outlier detection (eject instances failing real requests) layered on active probes, so health scales and reflects reality",
    "Scoped subscriptions/watches so a caller only receives changes for its dependencies, bounding propagation fan-out at 100k instances",
    "An explicit AP-vs-CP stance for the registry, with the failure story: what traffic does when the control plane partitions",
    "Zone/region-aware resolution and weighting so callers prefer local endpoints and fail over across zones deliberately, not randomly",
  ],
  followUps: [
    "An instance hard-crashes and never sends a deregister. How and how fast does it leave rotation?",
    "A healthy instance has one slow network blip and times out a health check. Does it get pulled? What keeps traffic from flapping?",
    "The discovery control plane is down for ten minutes. Can services still call each other? What's stale?",
    "A caller resolves a service a million times a second. Where does that lookup actually happen, and what does it cost?",
    "You deploy a service and 50 new instances join while 50 old ones leave. How do callers converge, and could any request hit a draining instance?",
  ],
};
