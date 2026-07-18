import type { Problem } from "./types";

export const modelEvalPlatform: Problem = {
  id: "model-eval-platform",
  title: "Design a model evaluation platform",
  blurb:
    "Decide whether a new model or prompt is actually better before shipping it — using judges that are cheap and biased, gold that is slow and scarce, and results that must be reproducible enough to trust the comparison.",
  prompt:
    "Design the internal platform an AI lab uses to decide whether a candidate change — a new model version, a fine-tune, a prompt edit — is better or worse than what's in production, before it ships. Someone kicks off an evaluation: it runs a suite of test cases against the candidate, scores the outputs, and reports how it compares to the current baseline. Scoring comes from a mix of cheap automated metrics, a stronger model acting as a judge, and human reviewers for the cases that matter. The results gate releases: a regression should block the ship. Walk me through how an eval run executes, how a result gets a trustworthy score, and how you decide the candidate is genuinely better rather than just looking better on this run.",
  requirements: [
    "Run large eval suites (many datasets, many test cases) against a candidate model or prompt and collect its outputs",
    "Score outputs through multiple methods — automated metrics, LLM-as-judge, and human review — and combine them into a comparable result",
    "Compare a candidate against a baseline across model/prompt versions and report whether it improved or regressed, per-dataset and overall",
    "Gate releases: surface regressions clearly enough that a bad change is blocked before it ships",
    "The hard part: the judges are unreliable (LLM-as-judge is noisy and biased, humans are slow and scarce) and runs are non-deterministic, so the platform must quantify how confident a comparison is, not just emit a single number, and a re-run must be reproducible enough that a difference means something",
  ],
  scale:
    "Dozens of eval suites totaling hundreds of thousands of test cases; multiple candidate versions evaluated per week; a full suite may issue millions of model calls (candidate outputs plus judge calls); results retained and comparable across months of model versions; human review capacity is a few thousand judgments per week at most",
  referenceArchitecture:
    "An eval run is defined by an immutable spec: which candidate (model version + decoding params + prompt template), which datasets (pinned to a content-addressed version, not 'the latest'), which scorers, and the random seeds. That spec is the provenance record — every stored result points back to the exact (model version, prompt, dataset version, scorer version, seed) tuple that produced it, so any number on a dashboard can be traced and any run can be reproduced. Execution is a fan-out job: a scheduler expands the suite into per-case tasks, calls the candidate to generate outputs (this is the expensive, rate-limited part and looks a lot like a large batch inference workload — queued, retried, checkpointed so a run can resume), and stores raw inputs and outputs, not just scores, so scoring can be re-run without re-generating. Scoring is layered by cost and trust. Automated metrics (exact match, string/embedding similarity, unit tests for code, format/constraint checks) are cheap, deterministic, and shallow — great for regressions they can catch, blind to quality. LLM-as-judge scales to everything but is itself a noisy, biased instrument: it has position bias (favors the first answer shown), verbosity bias, and self-preference (rates outputs from its own model family higher), so the platform must treat the judge as something to be calibrated and controlled — randomize/swap answer order and average, use pairwise preference rather than absolute 1–10 scores (more stable), pin and version the judge model and its rubric prompt, and periodically measure the judge's own agreement against human labels so you know its error rate. Human review is the gold standard but scarce, so it's spent deliberately: on a sampled subset, on cases where automated and judge scores disagree, and as the calibration set that tells you how far to trust the judge. Combining these isn't averaging three numbers — it's using the cheap signals broadly, the judge where it's been shown to correlate with humans, and humans to anchor and audit, with a confidence attached. Comparison and regression detection is the crux: a candidate scoring 4% higher on a run means nothing without variance. Because generation and judging are stochastic, you run multiple samples per case (or multiple seeds), compute per-dataset score distributions, and test whether the candidate-vs-baseline difference is statistically significant rather than within run-to-run noise; paired comparison (same cases, same judge, same order-controls) cuts variance sharply. Report effect size and a confidence interval per dataset, and be honest about multiple comparisons when a suite has dozens of slices (some will look 'significant' by chance). Gating policy then keys off that: block on a significant regression on protected datasets (safety, key capabilities), tolerate noise elsewhere, and never gate on a difference inside the confidence band. This is all offline eval on fixed datasets — necessary but not sufficient, because datasets drift from real traffic and can leak into training. So it feeds an online layer: the same candidate goes to an A/B or shadow test on live traffic scored by real outcomes/user signals, and the platform's job is to relate the two — offline gates the release to a small exposure, online confirms it, and disagreements between offline wins and online reality are themselves the most valuable signal (they tell you your eval set is stale). Equally valid variations: an Elo/Bradley-Terry ranking built from pairwise judgments across many candidates instead of absolute scores; a data warehouse plus notebooks instead of a bespoke results service; bootstrapping instead of parametric significance tests; a golden-set canary of hand-audited cases run on every candidate as a fast pre-check. What must be present regardless: reproducible provenance, judges treated as calibrated instruments with measured error, and regression decisions made against noise, not against a raw delta.",
  rubric: [
    {
      key: "judge-reliability",
      title: "Scoring composition & judge reliability",
      weight: 30,
      criteria:
        "Treats the three scoring methods as having different cost, coverage, and trustworthiness, and combines them accordingly rather than averaging three numbers: cheap automated metrics broadly, an LLM judge where it's been shown to correlate with humans, and scarce human review to anchor and audit. Crucially, treats LLM-as-judge as a noisy, biased instrument that must be calibrated and controlled — names concrete failure modes (position/order bias, verbosity bias, self-preference for its own model family) and defenses (order randomization/swapping, pairwise preference over absolute scores, versioned judge + rubric, measuring the judge's agreement against human labels so its error rate is known). A great answer attaches a confidence to a score and spends human review deliberately (sampling, disagreement cases, calibration); an adequate one says 'use an LLM to grade the outputs' and stops.",
    },
    {
      key: "reproducibility-provenance",
      title: "Reproducibility & provenance",
      weight: 25,
      criteria:
        "A result is meaningless unless it can be traced to exactly what produced it — model version, decoding params, prompt template, dataset version, scorer/judge version, and seeds — and a comparison is only trustworthy if a re-run is deterministic enough that a difference reflects the change and not the setup. Recognizes datasets must be pinned to an immutable version (not 'latest'), that raw inputs and outputs are stored so scoring can be re-run without re-generating, and that non-determinism must be controlled or measured rather than ignored. A strong answer makes provenance a first-class record every dashboard number points back to; a weak one stores only final scores and can't reconstruct or reproduce a run.",
    },
    {
      key: "regression-detection",
      title: "Regression detection & release gating",
      weight: 25,
      criteria:
        "Distinguishes a real quality change from run-to-run noise instead of trusting a raw delta: because generation and judging are stochastic, uses repeated samples/seeds and reasons about variance, statistical significance or confidence intervals, and effect size — ideally paired comparison on the same cases to cut variance. Gating policy follows from that: block on a significant regression (especially on protected datasets), don't gate on a difference inside the noise band, and account for many-slices multiple-comparisons risk. Separates a senior who asks 'is this difference real?' from someone who ships because the number went up.",
    },
    {
      key: "eval-architecture",
      title: "Execution at scale & offline-vs-online",
      weight: 20,
      criteria:
        "Handles the run itself as a large, expensive, rate-limited fan-out: queued/retried/checkpointed generation over hundreds of thousands of cases plus millions of judge calls, resumable rather than all-or-nothing, with generation and scoring separable so scoring can re-run cheaply. And it situates offline eval correctly — fixed datasets are necessary but drift from real traffic and can leak into training, so the design connects to an online A/B or shadow layer scored by real outcomes and treats offline-vs-online disagreement as signal that the eval set is stale, rather than believing offline is the whole truth.",
    },
  ],
  seniorAdditions: [
    "Continuously measuring the judge against a human-labeled calibration set and reporting the judge's own accuracy/agreement — so the confidence in every judged result is itself grounded in data, and a drifting judge is caught",
    "Pairwise/Elo-style ranking (Bradley-Terry) built from many pairwise preferences across candidates instead of brittle absolute 1–10 scores, which are more stable and sidestep score-scale drift",
    "Guarding against dataset contamination and overfitting to the eval set — held-out/rotating test sets, canary strings to detect training leakage, and treating a suite that everyone optimizes against as a burned benchmark",
    "Cost-aware scheduling of the eval itself: budgeting judge and human calls, using cheap metrics to pre-filter what gets escalated to the judge and what gets escalated to humans, and a fast golden-set canary on every candidate before the full suite",
    "Explicitly modeling the offline→online relationship: offline gates a small live exposure, online confirms with real outcomes, and the platform tracks how well offline wins predict online wins to know which datasets are actually predictive",
  ],
  followUps: [
    "Your LLM judge says the candidate wins 55% of head-to-head comparisons. How much of that is real preference versus the judge favoring whichever answer it saw first, or its own model family — and how would you find out?",
    "A candidate scores 3% higher than baseline on a 2,000-case suite. Do you ship it? What would you need to know to answer, and what if it's 3% higher on 1 of 40 datasets?",
    "You have budget for 2,000 human judgments this week against a suite of 200,000 cases. Where do you spend them, and what do they buy you that the automated scores don't?",
    "The candidate wins clearly offline but loses in the live A/B test. What are the possible causes, and which one worries you most about your eval platform itself?",
    "Someone re-runs last month's eval on the same model and dataset and gets a different number. Walk me through every place that non-determinism could have entered, and which ones you'd have controlled.",
  ],
};
