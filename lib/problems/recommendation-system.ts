import type { Problem } from "./types";

export const recommendationSystem: Problem = {
  id: "recommendation-system",
  title: "Design a recommendation system",
  blurb:
    "Picking a handful of items from hundreds of millions in milliseconds — splitting heavy offline learning from a tight online budget without the two drifting apart.",
  prompt:
    "Design the recommendation system that fills a feed or a 'you might like' rail. Given a user and a context, it returns a ranked list of items from a catalog of hundreds of millions, in a few tens of milliseconds. It learns from behavior — clicks, watches, purchases, skips — to get better over time. It has to say something reasonable for a brand-new user and for an item posted a minute ago, and the models it serves have to reflect what it learned without you retraining the world on every request.",
  requirements: [
    "Return a ranked list of relevant items for a user+context with low latency at serving time",
    "Reduce a catalog of hundreds of millions of items to a good final list in stages, not one pass",
    "Learn from user feedback (clicks/watches/purchases/skips) and improve over time",
    "Do something reasonable for brand-new users and brand-new items (cold start)",
    "Keep the features used to train the model consistent with the features used to serve it",
  ],
  scale:
    "Hundreds of millions of users and items, per-request serving budget of tens of milliseconds, billions of feedback events per day feeding training; you cannot score the whole catalog per request",
  referenceArchitecture:
    "The system splits into two stages because scoring hundreds of millions of items with a rich model per request is impossible in the latency budget. Candidate generation (retrieval) cheaply narrows the catalog to a few hundred/thousand plausible items — typically approximate nearest-neighbor lookup over precomputed user/item embeddings, plus complementary sources (recent/popular/followed, collaborative signals). Ranking then applies a heavier model to just those candidates to produce the final order, so expensive computation touches thousands of items, not hundreds of millions. Training is offline and periodic: batch/stream pipelines turn logged feedback into training data and learn the embeddings and the ranking model on a schedule; serving is online and reads those precomputed artifacts (embedding indexes, deployed model) so the request path never trains. A feature store is the seam between them — it computes and stores features so the SAME feature values and definitions are used at training time and serving time, killing train/serve skew (the classic silent killer where an offline-computed feature differs subtly from its online version and tanks live quality). Cold start is handled with content/metadata features and popularity/context priors until enough interactions accrue, and with exploration so new items get impressions to learn from. The feedback loop closes by logging what was shown and what happened — including the fact that you only see feedback on items you chose to show (position/selection bias), which must be accounted for or the model reinforces its own past choices. Capacity: embedding index must serve ANN in single-digit ms; ranking model latency × candidate count must fit the budget. Equally valid: two-tower retrieval vs inverted-index/tag retrieval vs graph-based; gradient-boosted trees vs deep nets for ranking; nearline feature updates vs fully batch — the non-negotiables are the funnel, the offline/online split, feature consistency, and a closed feedback loop.",
  rubric: [
    {
      key: "cold-start-feedback",
      title: "Cold start & feedback loop",
      weight: 30,
      criteria:
        "New users and new items get reasonable recommendations from content/context/popularity priors rather than nothing, AND the design closes the loop by logging impressions+outcomes to feed training — with awareness that you only observe feedback on what you showed (selection/position bias) and that exploration is needed or the system reinforces its own history.",
    },
    {
      key: "two-stage-funnel",
      title: "Staged candidate generation → ranking",
      weight: 25,
      criteria:
        "The catalog is narrowed in stages — a cheap, high-recall retrieval step that reduces hundreds of millions of items to a few hundred or thousand candidates (e.g. approximate-nearest-neighbor over learned embeddings, plus complementary sources like recent/popular/followed), followed by an expensive, high-precision ranking model applied only to those survivors — and the candidate can justify with rough numbers why single-pass scoring of the whole catalog can't fit the tens-of-ms budget. A strong answer notes that retrieval optimizes recall while ranking optimizes precision, and that a good item missed at retrieval can never be recovered by ranking.",
    },
    {
      key: "feature-consistency",
      title: "Feature store & train/serve consistency",
      weight: 25,
      criteria:
        "Features are managed so the values/definitions used in training match those used in serving (a shared feature layer), and the candidate can articulate train/serve skew and point-in-time correctness — why a feature computed differently offline vs online silently degrades live quality.",
    },
    {
      key: "offline-online",
      title: "Offline/online split & serving latency",
      weight: 20,
      criteria:
        "Heavy learning — embeddings and the ranking model — happens offline/periodically and is deployed as precomputed artifacts (an embedding index, a versioned model) that the request path only reads, so serving never trains. The online budget is respected explicitly: fast approximate retrieval plus ranking-model cost × candidate count fits the tens-of-ms envelope, and the model/index update path swaps in new artifacts without stalling live serving. A strong answer can point to the knob it would turn when the budget tightens — candidate count, model size, retrieval breadth — and name the quality it trades away.",
    },
  ],
  seniorAdditions: [
    "Explicit exploration/exploitation (e.g. bandit-style or injected exploration slots) so novel items accrue feedback instead of being starved by a greedy ranker",
    "Debiasing the training data for the fact that logged feedback is conditioned on what was previously shown (inverse-propensity weighting or similar)",
    "Nearline feature updates so fast-moving signals (last few clicks) are fresh at serving without a full retrain",
    "Multi-objective ranking that balances engagement against other goals (diversity, freshness, creator fairness, long-term retention) rather than optimizing clicks alone",
    "Guardrails and monitoring: offline metrics vs online A/B, feature drift/skew alarms, and fallback to popularity when a model or index is unhealthy",
  ],
  followUps: [
    "A brand-new video is uploaded. It has zero interactions. How does it ever get its first thousand views, and why won't your ranker just bury it forever?",
    "Your offline evaluation says the new model is 5% better but the live A/B test is flat or worse. Name the most likely cause and how you'd confirm it.",
    "A feature is computed one way in your training pipeline and another way in the serving path. What symptom do you see, and how would you have caught it before launch?",
    "The model only ever learns from items it chose to show. Why is that a problem, and what do you do about it?",
    "Your ranking model got 2x more expensive. What in your funnel do you turn to keep the request under budget, and what quality do you trade away?",
  ],
};
