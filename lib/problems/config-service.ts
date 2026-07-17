import type { Problem } from "./types";

export const configService: Problem = {
  id: "config-service",
  title: "Design a config / feature-flag service",
  blurb:
    "Push a flag flip to 100k hosts in seconds, keep reads instant and available even when your control plane is down, and be able to undo it.",
  prompt:
    "Design a service that holds dynamic configuration and feature flags for a large fleet of application servers. Engineers change a value or flip a flag in a UI — turn a feature on for 5% of users in Europe — and every server that reads that flag should start seeing the new value quickly and consistently. The application reads flags constantly, in the request hot path, so reads must be extremely fast. Tell me how config is stored, how a change propagates to the fleet, how targeting rules are evaluated, and what happens when your service has an outage.",
  requirements: [
    "Store config values and feature flags, edited through a control plane",
    "Serve reads to the application in the request hot path with negligible latency",
    "Propagate a change to the whole fleet quickly and land it consistently (not half the fleet on old, half on new for long)",
    "Support targeting/segmentation rules (by user %, region, attribute) evaluated per request",
    "Provide audit history and instant rollback; a bad flag flip must be recoverable fast",
    "The application must keep working even when the config service itself is unavailable",
  ],
  scale:
    "100k+ hosts reading config; each host does thousands of flag evaluations/sec locally; config changes are infrequent (dozens/day) but must propagate fleet-wide within seconds",
  referenceArchitecture:
    "The decisive insight is that reads and writes have wildly asymmetric rates: thousands of evaluations/sec/host but only dozens of changes/day fleet-wide. So evaluation happens locally on each host against an in-memory copy of the config — a client SDK caches the full ruleset and evaluates targeting rules in-process, making a read a memory lookup with no network hop. The control plane's job is distribution: on a change it produces a new immutable, versioned config snapshot and propagates it to the fleet, either by push (streaming/long-poll/pub-sub to connected hosts for seconds-level convergence) or pull (hosts poll a CDN/edge-cached snapshot on a short interval — simpler, slightly staler). Consistency across the fleet is achieved by shipping whole versioned snapshots and flipping atomically, so a host is always on some complete consistent version, never a half-applied change; monotonic versions prevent going backwards. Targeting (5% of users in Europe) is evaluated deterministically per request — hashing a stable user key into a bucket so the same user is consistently in-or-out and rollout percentages are stable, not re-rolled each call. The must-survive-outage property is served by the local cache being authoritative for reads: if the control plane is down, hosts keep evaluating the last-known-good snapshot and new hosts fall back to a bundled/last-persisted default — a config outage degrades propagation, never the application's read path. Audit/rollback fall out of immutable versioning: every change is a new version with author/time, and rollback is just re-pointing the fleet at a previous version. Capacity: distributing a small snapshot to 100k hosts is a fan-out problem best solved by edge caching / a fan-out tree / pub-sub rather than 100k hosts hammering one origin (thundering herd on publish). Equally valid: poll-a-CDN, a pub/sub push fabric, or gossip; the properties — local fast reads, atomic versioned propagation, fail-static availability, instant rollback — are what matter.",
  rubric: [
    {
      key: "propagation",
      title: "Fleet-wide propagation & convergence",
      weight: 30,
      criteria:
        "A change reaches 100k+ hosts within the required window without a thundering herd on publish (fan-out tree, edge cache, or push fabric — not 100k hosts polling one origin hard), and the candidate states a convergence/staleness bound and the push-vs-pull trade-off behind it. Separates a great answer: recognizing distribution — not storage — is the actual scaling problem here.",
    },
    {
      key: "read-availability",
      title: "Hot-path reads & fail-static availability",
      weight: 25,
      criteria:
        "Flag evaluation in the request path is a local in-memory operation, not a network call per read, justified by the read:write asymmetry. Crucially, the application keeps serving when the config service is down — reads fall back to last-known-good / safe defaults so a control-plane outage never takes down the callers. The candidate treats fail-static as a hard requirement, not a nice-to-have.",
    },
    {
      key: "consistency-targeting",
      title: "Rollout consistency & targeting evaluation",
      weight: 25,
      criteria:
        "The fleet lands on complete, atomically-applied versions so hosts are never stuck on a half-applied change, and targeting (percentage/region/attribute) is evaluated deterministically — e.g. a stable hash of a user key — so the same user stays consistently in or out of a rollout rather than flickering. The candidate reasons about what 'consistent rollout' means across a distributed fleet that can't all flip in the exact same instant.",
    },
    {
      key: "safety-rollback",
      title: "Audit, rollback & change safety",
      weight: 20,
      criteria:
        "Changes are versioned/immutable with an audit trail, and rollback is fast and boring (re-point to a prior version), so a bad flip is recoverable in seconds. The candidate adds guardrails a real system needs: staged/gradual rollout, a kill switch, and validation before a broken config is fanned out to everything.",
    },
  ],
  seniorAdditions: [
    "Staged/canary rollout of a config change itself — a handful of hosts first, watch health, then fleet — so a bad flag is caught before it's everywhere",
    "Schema/type validation and dependency checks in the control plane so a malformed value can't be published fleet-wide",
    "A stable bucketing scheme (consistent hash of user id) so ramping 5%→10% only adds users and never re-rolls the existing cohort",
    "Change-event streaming so an SDK can react instantly (flip a flag) rather than waiting a poll interval, with poll as the fallback",
    "Observability on convergence: knowing what fraction of the fleet is on which version, and alerting when hosts are stuck behind",
  ],
  followUps: [
    "Your entire config control plane is down for an hour. What do the 100k application servers do, and does any user-facing request fail?",
    "You flip a flag on and it takes down checkout. How fast can you undo it, and what exactly does 'undo' do to the fleet?",
    "During propagation, half the fleet is on v41 and half on v42 for a few seconds. When is that a bug, and how do you bound it?",
    "You ramp a feature from 5% to 10% of users. Does a user who was in the 5% ever get dropped back out? Why does that matter?",
    "A new host boots during a control-plane outage and has never seen any config. What flag values does it use?",
  ],
};
