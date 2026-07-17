import type { Problem } from "./types";

export const featureFlags: Problem = {
  id: "feature-flags",
  title: "Design a feature flag & experimentation platform",
  blurb:
    "Decide on/off for a user in microseconds on the serving path, target by segment, ramp a rollout gradually — and keep every server's view of the flags consistent as they change.",
  prompt:
    "Design a feature flag platform that application code calls to decide, per request, whether a feature is on for a given user — often many times within a single request, right on the serving path. Product and engineering teams define flags with targeting rules (on for internal users, 10% of users in Canada, everyone on the beta tier) and ramp rollouts up or down over time. The evaluation must be extremely fast because it's in the hot path of every request, the targeting must be correct and stable (a user shouldn't flicker in and out of a rollout), and every serving host must converge on the same flag state quickly when a rule changes. Tell me how flags and rules are stored and edited, how evaluation stays ultra-low-latency on the serving path, how targeting and gradual rollout are computed, and how flag state stays consistent across the fleet as it changes.",
  requirements: [
    "Define flags with targeting/segmentation rules (user attributes, %, region, tier) via a control plane",
    "Evaluate a flag for a given user on the serving hot path with ultra-low (sub-millisecond) latency",
    "Support gradual rollout: ramp a flag from 1% → 100% (and back down) smoothly",
    "Targeting is deterministic and stable — a user doesn't flicker in/out as they're re-evaluated",
    "Flag state stays consistent across the serving fleet; a change converges quickly everywhere",
    "The serving path keeps working (with safe defaults) if the flag platform is unavailable",
  ],
  scale:
    "Thousands of serving hosts, each doing tens of thousands of flag evaluations/sec locally (millions/sec fleet-wide), millions of distinct users; rule changes are infrequent (hundreds/day) but must converge fleet-wide in seconds; evaluation latency budget is microseconds",
  referenceArchitecture:
    "The governing asymmetry is read versus write: millions of evaluations/sec fleet-wide but only hundreds of rule changes/day — so evaluation must be local and writes are a distribution problem, not a throughput one. Serving path: a client SDK embedded in each application holds the full ruleset in memory and evaluates flags in-process, making an evaluation a pure local computation (a map lookup plus a rule check plus a hash) with no network hop per call — this is the only way to hit a microsecond budget at tens of thousands of evals/sec/host. The control plane stores flag definitions and targeting rules, provides the editing UI, versions every change, and its real job is to distribute the ruleset to the fleet: on a change it publishes a new immutable, versioned snapshot and propagates it by push (streaming/pub-sub to connected SDKs for seconds-level convergence) or pull (SDKs poll a CDN/edge-cached snapshot on a short interval — simpler, slightly staler); the candidate should name the push/pull trade. Consistency across the fleet comes from shipping whole versioned snapshots and switching atomically, so a host is always on some complete consistent version and never a half-applied rule change, with monotonic versions preventing regressions. Deterministic targeting is the correctness crux: rollout membership is computed by hashing a stable key (user id, plus flag/salt) into a bucket in [0,100) and comparing to the rollout percentage — the same user always lands in the same bucket, so they stay consistently in or out and ramping 5%→10% only adds users rather than re-rolling the cohort; this makes evaluation deterministic without any per-user state and stable across every host and every call. Segmentation rules (region, tier, attribute) are evaluated against the request/user context passed in at call time. Fail-static availability is a hard requirement: because the SDK's in-memory ruleset is authoritative for reads, if the control plane is down hosts keep evaluating the last-known-good snapshot and a cold-starting host falls back to bundled defaults — a platform outage degrades propagation freshness, never the serving path. Audit/rollback fall out of immutable versioning: every change is a new version with author/time and rollback is re-pointing the fleet at a prior version (fast and boring); a kill switch and staged rollout of the change itself guard against a bad rule fanning out everywhere at once. Capacity: distributing a small snapshot to thousands of hosts is a fan-out problem (avoid a thundering herd on publish via edge caching / a fan-out tree / pub-sub); the evaluation load is handled entirely locally so it never touches the control plane. Equally valid: LaunchDarkly-style streaming SDKs, poll-a-CDN, or a sidecar that holds the ruleset — the properties (local microsecond evaluation, atomic versioned convergence, stable deterministic bucketing, fail-static, instant rollback) are what matter.",
  rubric: [
    {
      key: "hot-path-availability",
      title: "Ultra-low-latency evaluation & fail-static serving",
      weight: 30,
      criteria:
        "Flag evaluation on the serving path is a purely local, in-process computation — no network hop per call — justified by the read:write asymmetry, so it meets a microsecond budget at the stated eval rate. And the serving path keeps working with safe defaults / last-known-good when the platform is down; a control-plane outage never fails the application's requests. The candidate treats both sub-ms evaluation and fail-static as hard requirements. Separates a great answer: seeing that a network call per evaluation is disqualifying at this volume.",
    },
    {
      key: "targeting-stability",
      title: "Deterministic targeting & stable gradual rollout",
      weight: 25,
      criteria:
        "Rollout membership is computed deterministically from a stable hash of the user key so the same user stays consistently in or out — no flickering across calls or hosts — and ramping a percentage up only adds users rather than re-rolling the existing cohort. Segmentation by attribute/region/tier is evaluated against per-request context. The candidate reasons about what 'stable rollout' means and why naive random sampling per call is wrong.",
    },
    {
      key: "propagation-consistency",
      title: "Fleet convergence & consistency of flag state",
      weight: 25,
      criteria:
        "A rule change converges across the fleet within the required window without a thundering herd on publish, and hosts switch atomically between complete versioned snapshots so none is ever stuck on a half-applied change; the candidate states a convergence/staleness bound and the push-vs-pull trade. Recognizes that distribution — not storage or throughput — is the real scaling problem here, given the read:write asymmetry.",
    },
    {
      key: "control-safety",
      title: "Rule management, rollback & change safety",
      weight: 20,
      criteria:
        "Flag definitions/rules are edited through a control plane with versioning and audit, and rollback is fast and boring (re-point to a prior version). The candidate adds the guardrails a real system needs — kill switch, staged/canary rollout of a change before it's fleet-wide, and validation so a malformed rule can't be published to everything — treating a bad flag flip as an expected operational event, not a surprise.",
    },
  ],
  seniorAdditions: [
    "A stable bucketing scheme (consistent hash of user id + flag salt) so ramping 5%→10% only adds users and never drops the existing cohort, and independent flags don't correlate",
    "Streaming change delivery to SDKs for seconds-level convergence with polling as a fallback, so a flip lands fast but degrades gracefully",
    "Staged/canary rollout of the flag change itself (a few hosts, watch health, then fleet) plus a kill switch, so a bad rule is caught before it's everywhere",
    "Consistency for a single user across services in one request (evaluate once and propagate the decision, or share the same bucketing) so a user isn't in the feature on one service and out on another",
    "Local evaluation with exposure/telemetry logged asynchronously off the hot path, so measuring who saw what never slows the decision",
  ],
  followUps: [
    "You evaluate flags tens of thousands of times a second per host. Why can't each evaluation be a network call, and what is it instead?",
    "You ramp a feature from 5% to 10%. Does anyone who was in the 5% get dropped out? Why does the answer matter?",
    "The flag platform is completely down for an hour. What flag values do your serving hosts use, and does any user request fail?",
    "A flag change lands on half the fleet a few seconds before the other half. When is that a real bug, and how do you bound the window?",
    "A rule flip breaks checkout. How fast can you undo it, and what exactly does 'undo' do across thousands of hosts?",
  ],
};
