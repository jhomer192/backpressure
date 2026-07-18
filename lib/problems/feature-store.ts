import type { Problem } from "./types";

export const featureStore: Problem = {
  id: "feature-store",
  title: "Design a feature store",
  blurb:
    "The same feature definition has to produce identical values in a batch training job and a single-digit-millisecond online lookup — or your models silently rot.",
  prompt:
    "Design a feature store: the system that computes, stores, and serves the input features for machine learning models across many teams. It has two very different consumers. Offline, data scientists build training sets — they take a table of labeled examples, each with an entity id and a timestamp, and need the feature values as they were at that moment to train a model. Online, a deployed model handling a live request needs the current feature values for one entity back in a few milliseconds so it can make a prediction. Features come from batch jobs over warehouse tables and from streaming events. Walk me through how a feature is defined, computed, stored, and served to both of those consumers, and how a model gets the same answer in both places.",
  requirements: [
    "Let users define a feature once (its entity, its computation, its source) and both serve it online and materialize it into training sets",
    "Serve online feature vectors for a given entity at low latency for live inference",
    "Build training sets by joining features onto a set of labeled events, each with its own timestamp",
    "Support both batch-computed features (recomputed periodically) and streaming features (updated continuously), and let features be discovered and reused across teams",
    "The hard part: the same feature definition must yield the same value offline and online (no training/serving skew), and training-set joins must use each feature's value as of the label's timestamp without leaking any data from after it (point-in-time correctness)",
  ],
  scale:
    "Thousands of feature definitions across hundreds of models and dozens of teams; millions of entities (users, merchants, devices); online lookups at tens of thousands of QPS with a p99 budget in the single-digit milliseconds for a full feature vector; training sets joining hundreds of features onto tens to hundreds of millions of labeled rows; streaming features that must reflect events seconds old, batch features refreshed hourly to daily",
  referenceArchitecture:
    "A feature is a named transformation attached to an entity (e.g. user), registered in a central registry that holds its definition, owner, source, freshness, and version. From that one definition, values flow to two stores that share nothing but the definition: an offline store (columnar tables in a warehouse/lake, keyed by entity and event-time, holding full history) and an online store (a low-latency key-value store keyed by entity, holding only the latest value per feature). Materialization jobs compute feature values from sources and write them to both places — the same transformation logic must drive both writes, because if the batch pipeline and the online pipeline compute the feature differently, the model sees one distribution at training time and another at inference time and quietly degrades; this training/serving skew is the thing the whole design exists to prevent. The cleanest defenses are a single shared transformation applied to both paths, or continuously logging the exact features served online and reusing those logs as training data so parity is definitional rather than hoped-for. Online serving is a read path: an inference caller asks for a named feature set for one (or a batch of) entity ids, and the store returns the current vector with a tight p99 — so the online store is denormalized to the read (the vector for an entity is cheap to fetch), and streaming features land there with low write-to-read lag while batch features are pushed on each recompute. Training-set construction is the subtle part: given labeled rows (entity, timestamp, label), the system performs a point-in-time (as-of) join — for each row it takes each feature's value whose event-time is the latest one at or before that row's timestamp, never a later one. Getting this wrong leaks future information into the training set, the offline metrics look great, and the model fails in production; correctness here means respecting per-feature timestamps and any real-world data-arrival delay, not just joining on the label date. Backfills recompute history for a new or changed feature over the offline store so it can appear in training sets for past labels. A registry/catalog makes features discoverable and reusable so teams don't redefine 'user's 7-day spend' five subtly different ways, and versioning lets a definition change without silently altering a model already depending on the old one. Capacity: at tens of thousands of QPS with a few-ms budget, the online store must serve from memory/SSD with the vector pre-assembled; a training join over hundreds of millions of rows is a distributed as-of join, throughput- not latency-bound. Equally valid variations: one physical store serving both roles vs. two purpose-built stores; push materialization vs. on-demand/on-read computation for cheap features; embedding transformations in the store vs. treating it as storage for values computed upstream; and using served-feature logging vs. shared transform code as the primary skew defense. What is not negotiable is that offline and online agree on values, and that training joins are point-in-time correct.",
  rubric: [
    {
      key: "training-serving-parity",
      title: "Training/serving parity (skew avoidance)",
      weight: 35,
      criteria:
        "Treats the risk that a feature computes to a different value offline (for training) than online (for inference) as the central problem, and names a concrete mechanism that makes the two agree by construction — e.g. a single shared transformation driving both writes, or logging exactly the features served online and training on those logs — rather than two independently-maintained pipelines that are hoped to match. A strong answer explains WHY skew is so dangerous (it degrades the model silently; offline metrics stay fine) and identifies where skew creeps in even with shared code: different source freshness, different null/default handling, streaming vs. batch aggregation windows. An adequate answer stores features for both consumers but has no answer for how it guarantees they're equal; a great one makes parity definitional, not a matter of discipline.",
    },
    {
      key: "point-in-time-correctness",
      title: "Point-in-time correctness of training sets",
      weight: 27,
      criteria:
        "Recognizes that building a training set is a point-in-time (as-of) join: for each labeled row, each feature is taken at its value as of the row's own timestamp, and no value from after that timestamp may enter the row. Explicitly identifies the failure — leaking future data inflates offline accuracy and the model fails in production — and treats it as a correctness trap, not a performance detail. A strong answer handles per-feature event-times (features join at different historical points, not one global cutoff) and reasons about real data-arrival/availability delay (a value that only landed hours after its event-time was not actually knowable at prediction time). Merely 'joining features onto labels by date' without per-row, per-feature as-of semantics does not pass.",
    },
    {
      key: "online-serving-freshness",
      title: "Online serving latency & freshness",
      weight: 20,
      criteria:
        "The online read path returns a full feature vector for an entity within a tight latency budget at high QPS, which means the vector is cheap to fetch (denormalized/pre-assembled to the read) and served from a store built for point lookups, not recomputed per request. A strong answer separates freshness regimes — streaming features must reach the online store with low write-to-read lag while batch features refresh on a slower cycle — and reasons about the resulting staleness each model tolerates, plus what happens on a lookup miss or partial vector. Distinguishes an answer that just 'caches features' from one that ties the QPS and p99 target to how the store is keyed and kept fresh.",
    },
    {
      key: "lifecycle-reuse-backfill",
      title: "Feature lifecycle: registry, versioning, reuse & backfill",
      weight: 18,
      criteria:
        "Features are defined once in a discoverable registry so teams reuse rather than silently re-implement the same feature, and definitions are versioned so changing one doesn't quietly alter the inputs of a model already depending on it. A strong answer covers backfilling a new or changed feature across history so it can be used in training sets for past labels, and treats ownership, lineage, and monitoring (a feature going stale or drifting) as first-class. An adequate answer stores and serves features but has no story for governance across many teams; a senior answer explains how reuse and versioning prevent the store from decaying into thousands of near-duplicate, unaudited definitions.",
    },
  ],
  seniorAdditions: [
    "Uses served-feature logging as the primary skew defense — persisting the exact vectors returned online and reusing them as training data — so training/serving parity is guaranteed by construction rather than by keeping two pipelines in sync",
    "Reasons about data-availability/arrival lag in point-in-time joins: not just event-time <= label-time, but whether the value had actually landed and was queryable at prediction time, avoiding a subtler form of leakage",
    "Monitors feature and label distribution drift and staleness in production, and can distinguish a data-quality regression from genuine population shift",
    "Handles on-demand features that depend on request-time inputs (available only at inference), and explains how those are kept consistent between training and serving despite having no batch source",
    "Thinks about cost and materialization strategy per feature — push-materialize hot features vs. compute-on-read cheap ones — and about entity/vector cardinality driving online store sizing",
  ],
  followUps: [
    "A model's offline evaluation looks excellent but it performs badly in production. Nothing in the model changed. Walk me through how your feature store could be the cause.",
    "I want to add a 'user's average order value over the last 30 days' feature and use it to train on two years of historical labels. What has to happen, and where can it go wrong?",
    "A feature is computed by a nightly Spark job for training and by a streaming pipeline for online serving. How do you know they produce the same number, and what would you do if they don't?",
    "For a label event at 3:00:00pm, one of my features is derived from a transaction that occurred at 2:59:58pm but only landed in the warehouse at 4:00pm. Should that feature value be in the training row? Why?",
    "Two teams both build 'is this account risky'. How does your system stop that, and if one team needs to change the definition, how do you avoid breaking the other team's live model?",
  ],
};
