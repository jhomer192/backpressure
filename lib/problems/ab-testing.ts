import type { Problem } from "./types";

export const abTesting: Problem = {
  id: "ab-testing",
  title: "Design an A/B testing / experimentation platform",
  blurb:
    "Deterministic bucketing at the edge, exposure logging you can trust, and a stats pipeline that stops people from shipping noise.",
  prompt:
    "Design a platform that lets product teams run controlled experiments: an engineer defines an experiment with variants and a traffic split, and every request the system decides which variant a given user sees. It must assign users to variants consistently, record who was exposed to what, aggregate the resulting metrics, and tell teams whether a variant actually moved a metric or whether the difference is noise. Design the assignment path, the exposure/metric pipeline, and how a result gets called significant.",
  requirements: [
    "Assign each user to a variant according to a configured traffic split (e.g. 50/50, or 5% ramp)",
    "A user's assignment is stable — they see the same variant on every visit for the life of the experiment",
    "Log exposures (who saw which variant, when) and join them against downstream metric events",
    "Aggregate per-variant metrics and report whether a difference is statistically significant",
    "Support guardrail metrics that can flag or auto-halt a harmful experiment",
    "Assignment must be fast enough to sit in the request path without adding meaningful latency",
  ],
  scale:
    "Hundreds of concurrent experiments; ~100M assignment decisions/day across tens of millions of users; billions of metric events/day to be joined against exposures; experiment configs change many times a day and must propagate within seconds.",
  referenceArchitecture:
    "Assignment is a pure function evaluated as close to the request as possible (edge/SDK/service): variant = f(hash(experimentSalt + unitId)) mapped onto the split buckets. Hashing the unit id (user id, device id, or account id) with a per-experiment salt makes the decision deterministic and stateless — the same user always lands in the same bucket without a database lookup, and different experiments are independent because the salt differs. The traffic split is a partition of the hash space (e.g. buckets 0–4999 → treatment for a 5% ramp), so ramping up is just widening a range, and consistent hashing over buckets keeps already-assigned users put when you expand. Experiment configs (variants, splits, targeting, salts, status) live in a control-plane store and are pushed to the assignment layer via a fast-propagating distribution channel so a pause takes effect in seconds. The critical correctness rule: an exposure is logged only when assignment actually influences what the user sees, and analysis counts only exposed units — otherwise dilution and sample-ratio bugs corrupt the result. Exposure events and downstream metric events flow into an event pipeline (stream + durable log) and are joined by unit id in an offline/near-line aggregation job that computes per-variant metric means, variances, and counts. Significance is computed with a proper test (two-sample t-test / z-test for proportions, or sequential/Bayesian methods if teams peek continuously) with correction for multiple comparisons; the platform surfaces effect size and confidence intervals, not just a p-value. Guardrail metrics (latency, error rate, revenue) are monitored continuously and can trip an automatic rollback. A sample-ratio-mismatch check compares observed vs. expected bucket proportions to catch assignment or logging bugs before anyone trusts the numbers. Capacity: assignment is CPU-only hashing so it scales trivially and horizontally; the real load is the metric-join pipeline over billions of events, handled by partitioned stream processing and columnar aggregation. Equally valid: server-side assignment service vs. client SDK, streaming vs. batch aggregation, and frequentist vs. sequential/Bayesian stats — the design must be coherent about the trade each makes.",
  rubric: [
    {
      key: "assignment",
      title: "Stable, low-overhead variant assignment",
      weight: 30,
      criteria:
        "Assignment is deterministic and repeatable for a given unit without a per-request storage lookup — a user lands in the same variant on every visit by construction, not by remembering a prior decision. The scheme keeps experiments independent of one another, maps a configurable split onto the assignment space, and lets a ramp widen without reshuffling already-assigned users. Candidate reasons about what the unit of assignment should be (user vs. device vs. account) and why, and keeps the decision cheap enough to sit inline.",
    },
    {
      key: "exposure-integrity",
      title: "Exposure logging & analysis integrity",
      weight: 30,
      criteria:
        "Records exposure only where the assignment genuinely affected the experience, and analyzes only exposed units — the candidate sees that counting everyone eligible, or logging exposure before it matters, biases the result. Exposures are durably captured and joinable to downstream metric events per unit. Strong answers call out failure modes that silently corrupt experiments: dilution, sample-ratio mismatch, and mixing units, and propose a check (e.g. observed-vs-expected split) that catches them.",
    },
    {
      key: "stats-significance",
      title: "Metric aggregation & statistical rigor",
      weight: 25,
      criteria:
        "Turns raw events into per-variant metric estimates and decides significance with a defensible method rather than eyeballing a difference — the candidate ties the method to how teams actually use it (continuous peeking vs. fixed horizon) and accounts for multiple comparisons. Reports effect size / confidence, not just a yes/no, and understands why a difference can be real but too small to matter, or apparent but within noise given the sample.",
    },
    {
      key: "guardrails-ops",
      title: "Guardrails, config propagation & safety",
      weight: 15,
      criteria:
        "Treats a live experiment as something that can hurt users: guardrail metrics are watched and a harmful variant can be paused/rolled back quickly, and config changes propagate to the assignment layer fast enough that a kill actually kills. Reasons about how stale config or a slow rollout undermines that promise.",
    },
  ],
  seniorAdditions: [
    "Sequential testing or always-valid inference so teams that peek at dashboards don't inflate false-positive rates",
    "CUPED / variance reduction using pre-experiment covariates to reach significance with less traffic",
    "Mutual-exclusion / layered experiments so overlapping tests don't confound each other, with a shared hashing scheme that keeps layers independent",
    "Automated sample-ratio-mismatch alerting that quarantines an experiment's results the moment bucketing looks wrong",
    "Holdback / long-term holdout groups to measure cumulative and novelty-decayed effects beyond the experiment window",
  ],
  followUps: [
    "A user clears cookies / switches devices mid-experiment. What variant do they get, and what does that do to your analysis?",
    "Your treatment shows a 2% lift with p=0.04 after a team refreshed the dashboard 30 times. Do you believe it? Why or why not?",
    "The treatment and control groups came out 53/47 on a 50/50 split. What does that tell you and what do you do?",
    "How do you run two experiments on the same surface without one contaminating the other?",
    "A guardrail metric (error rate) spikes for the treatment. Walk through exactly how the experiment gets stopped and how fast.",
  ],
};
