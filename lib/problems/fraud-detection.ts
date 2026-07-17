import type { Problem } from "./types";

export const fraudDetection: Problem = {
  id: "fraud-detection",
  title: "Design a real-time fraud detection system",
  blurb:
    "Score every transaction in a few milliseconds against features that must be fresh, then close the loop from confirmed fraud back into the model.",
  prompt:
    "Design a system that scores payment transactions for fraud in real time, inline with authorization. When a charge comes in, you have a tight latency budget to return approve / decline / challenge. The decision needs features about the card, the user, the device, and recent velocity ('how many transactions in the last 60 seconds?'), which must be fresh at decision time. You combine hand-written rules with an ML model. Fraud labels arrive later — from chargebacks, manual review, and user reports — and must feed back to improve the system. The central tension is that a decline on a legitimate customer is very costly (lost sale, angry user) and a missed fraud is costly too, so you're optimizing a precision/recall trade-off under a hard latency ceiling, and adversaries adapt to whatever you deploy.",
  requirements: [
    "Score each transaction inline within a strict latency budget and return a decision",
    "Look up fresh per-entity features, including recent-velocity aggregates, at decision time",
    "Combine deterministic rules with an ML model score into one decision",
    "Feed delayed fraud labels (chargebacks, reviews, reports) back to improve the system",
    "Explicitly manage the false-positive vs. false-negative trade-off, tunable per context",
  ],
  scale:
    "Tens of thousands of transactions/sec at peak, single-digit-to-low-tens-of-ms budget for the scoring decision, features spanning many entities (card, user, device, merchant), labels arriving hours to weeks after the transaction",
  referenceArchitecture:
    "At decision time the flow is: request → feature lookup → rules + model → decision, all within the latency budget, so the scoring path only ever does fast reads, never heavy computation. Features come from a low-latency online feature store (in-memory / KV) keyed by entity; the expensive part — computing velocity and behavioral aggregates — is done off the critical path by a streaming pipeline that consumes the transaction event stream and continuously updates counters/windows (e.g. count in last 60s via sliding windows) so the online read is O(1). This is the online/offline split of a feature store: the same feature definitions are computed in batch/stream for training and served online for inference, kept consistent to avoid training/serving skew. Rules (deterministic, explainable, instantly changeable — e.g. hard blocks, allowlists, velocity thresholds) run alongside a model score; a policy layer combines them into approve/decline/challenge, where the decision threshold is a tunable knob on the precision/recall curve set by business cost, and 'challenge' (step-up auth) is a cheap hedge that avoids a hard decline on ambiguous cases. Every decision and its feature vector are logged for later joining with labels. The feedback loop: labels (chargebacks weeks later, manual-review outcomes, user reports) are joined back to the logged decisions to produce training data; models are retrained/evaluated offline and rolled out via shadow/canary scoring and champion-challenger comparison before taking traffic, because a bad model is a business incident. Because adversaries adapt, monitoring watches score distributions and feature drift, and rules give a fast lever to respond to a new attack before the model can be retrained. Availability posture differs from a ledger: if scoring is degraded you need a defined fallback (fail-open to rules-only, or fail-closed to challenge) chosen by risk appetite, not an outage. Capacity: read-heavy on the feature store at high QPS with a hard tail-latency requirement, so p99 (not just mean) drives the design; the stream pipeline must keep aggregates fresh under load. Equally valid alternatives: streaming aggregation vs. approximate sketches for velocity; a single model vs. an ensemble/rules-first cascade; synchronous inline model vs. precomputed risk with inline rules; fail-open vs. fail-closed defaults.",
  rubric: [
    {
      key: "latency-path",
      title: "Low-latency scoring path & feature freshness",
      weight: 30,
      criteria:
        "Scoring stays within a tight latency budget by doing only fast reads inline, with heavy aggregate/velocity computation moved off the critical path (precomputed and served from a low-latency store) so recent-velocity features are still fresh at decision time. The candidate reasons about tail latency (p99), not just averages, at high QPS. A great answer explains how a 'count in the last 60 seconds' feature is kept both fresh and O(1) to read.",
    },
    {
      key: "rules-and-model",
      title: "Rules + model decisioning",
      weight: 25,
      criteria:
        "Deterministic rules and an ML score are combined into one decision, with rules providing an explainable, instantly-changeable lever and the model providing generalization. There is a defined decision policy (approve/decline/challenge) rather than a raw score. A great answer justifies why you keep both — rules to respond to a novel attack immediately, model to catch what rules miss — and where the decision threshold lives.",
    },
    {
      key: "feedback-loop",
      title: "Feedback loop & label handling",
      weight: 25,
      criteria:
        "Delayed labels (chargebacks, manual review, reports) are joined back to the logged decision + feature vector to build training data, and new models are validated safely (shadow/canary/champion-challenger) before taking traffic. The candidate accounts for label latency and avoiding training/serving skew (same feature definitions online and offline). A great answer treats model rollout as a risk-managed process and addresses feedback bias — you only get labels on transactions you approved.",
    },
    {
      key: "precision-recall",
      title: "False-positive/negative trade-off & resilience",
      weight: 20,
      criteria:
        "The false-positive vs. false-negative trade-off is explicit and tunable to business cost, not left as an accuracy hand-wave, and 'challenge/step-up' is used to avoid hard declines on ambiguous cases. There is a defined degraded-mode behavior (fail-open vs. fail-closed) when scoring is impaired, and awareness that adversaries adapt. A great answer ties the threshold to the relative cost of a false decline vs. a missed fraud and monitors drift.",
    },
  ],
  seniorAdditions: [
    "Online/offline feature parity enforced from shared feature definitions to eliminate training/serving skew, with point-in-time-correct label joins to avoid leakage",
    "Explicit handling of feedback/selection bias — you only observe outcomes for approved transactions — via holdout/exploration or reject inference",
    "Shadow and champion-challenger deployment with automated rollback on live metric regression, treating a model push like a code deploy",
    "Explainability/reason codes on declines for compliance and dispute handling, and adverse-action requirements where regulated",
    "Adaptive-adversary posture: drift monitoring on features and scores, plus fast rule levers to blunt a new attack pattern before retraining",
  ],
  followUps: [
    "Your model service adds 40ms and blows the latency budget under peak load. What gives, and what does a transaction see while it's degraded?",
    "How do you compute 'number of transactions on this card in the last 60 seconds' fresh, at 20k TPS, without doing it inline?",
    "A fraud ring adapts overnight and your model misses it. What can you change in minutes versus what takes a retrain?",
    "Chargeback labels arrive 6 weeks late and only for transactions you approved. How does that bias your training data, and what do you do about it?",
    "How do you decide the score threshold, and who owns the call that a 2% false-decline rate is acceptable?",
  ],
};
