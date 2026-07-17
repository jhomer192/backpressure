import type { Problem } from "./types";

export const contentModeration: Problem = {
  id: "content-moderation",
  title: "Design a content moderation system",
  blurb:
    "Deciding which of millions of daily user posts to block, allow, or escalate — routing the machine's uncertain calls to a finite pool of human reviewers, and staying fair enough to survive an appeal.",
  prompt:
    "Design the system that moderates user-generated content on a large platform — posts, comments, images, video, messages. Every piece of content must be checked against policy (violence, hate, sexual content, spam, self-harm, etc.). Most is handled automatically, but the ambiguous or high-stakes cases go to human reviewers, whose decisions also feed back to improve the automated classifiers. Some content must be blocked before it's ever shown (e.g. clearly illegal material); most can be checked slightly after posting. Users whose content is actioned can appeal, and those appeals must be handled. The volume is enormous and reviewers are a scarce, expensive resource.",
  requirements: [
    "Ingest all user-generated content and classify it against multiple policy categories, across text/image/video",
    "Automatically action clear cases (allow/block/limit) and route uncertain or high-severity cases to human review",
    "Block a class of content synchronously before display; check the rest asynchronously just after posting",
    "Prioritize a finite pool of human reviewers toward the highest-impact/most-urgent items",
    "Support appeals/overturns, and feed human decisions back to improve the automated classifiers over time",
  ],
  scale:
    "Hundreds of millions to billions of items posted per day, machine classification in tens to low-hundreds of ms for the synchronous path, human reviewers numbering only in the thousands (many orders of magnitude fewer than items), and appeals on a small but non-trivial fraction",
  referenceArchitecture:
    "The organizing idea is a funnel from cheap-and-automatic to expensive-and-human, because there is no world in which humans look at every item — reviewers are smaller than the item stream by many orders of magnitude, so the machine must resolve the overwhelming majority and hand humans only what it can't confidently decide. Ingestion puts all content on a durable stream; classifiers (ML models per modality/policy plus fast deterministic rules and hash-matching for known-bad content) score each item across policy categories with a confidence. A decision layer maps scores to actions using thresholds: high-confidence violations are auto-actioned (block/limit/remove), high-confidence-clean is allowed, and the uncertain middle band — plus anything high-severity regardless of confidence — is routed to human review. This makes the confidence/threshold placement the core tradeoff: push thresholds toward automation and you get speed and coverage but more wrong calls (false positives that censor good content, false negatives that leave harm up); pull them toward review and you get accuracy but overflow a queue humans can't drain. Latency is split by severity: a narrow class of egregious/illegal content (often matched by hashes/known-bad databases or high-precision models) is checked synchronously and blocked before display, while the bulk is checked asynchronously moments after posting so the posting path stays fast and the rare pre-block cases are the ones worth the latency. Because the review pool is the true bottleneck, items are queued and PRIORITIZED, not FIFO: by predicted severity, virality/reach (a post about to go viral outranks an ignored one), potential harm, and appeal status — so scarce reviewer time goes to the highest-impact items and low-risk backlog can wait or be sampled. Reviewers work the queues through tooling; their decisions are the ground truth that (a) resolve the case, (b) become labeled training data to retrain and recalibrate the classifiers, closing the loop, and (c) can overturn machine actions. Appeals are a first-class re-review flow: an actioned user contests, the item re-enters review (often at higher priority / with a fresh reviewer), and overturns both correct the individual case and signal classifier error. Capacity: at a billion items/day (~12k items/sec average, far spikier at peak) the machine layer must be horizontally scaled and mostly automatic; even routing 1% to humans would be ~10M/day — impossible — so realistic review rates are a tiny sampled/high-signal fraction, which is exactly why prioritization and good thresholds matter more than raw reviewer count. Equally valid: different model architectures per modality, third-party classifiers/hash-sharing consortia (e.g. for known illegal media), and various queue designs; the non-negotiables are the automate-most/escalate-uncertain funnel, an explicit precision/recall (false-positive vs false-negative) tradeoff at the decision thresholds, sync-block-vs-async-check by severity, prioritized allocation of scarce reviewers, and a human-decision feedback loop with appeals.",
  rubric: [
    {
      key: "automation-funnel",
      title: "Automate-most / escalate-uncertain funnel",
      weight: 30,
      criteria:
        "Machine classification resolves the vast majority automatically and routes only low-confidence or high-severity cases to humans, and the candidate grasps the scale reality that humans cannot review more than a tiny fraction — so the design is built around confidence thresholds deciding auto-action vs escalation, not around humans as a backstop for everything.",
    },
    {
      key: "accuracy-tradeoff",
      title: "Accuracy vs. coverage tradeoff",
      weight: 25,
      criteria:
        "The candidate treats the decision thresholds as an explicit tradeoff between false positives (wrongly actioning good content) and false negatives (leaving harmful content up), tunable per policy severity, rather than assuming the classifier is simply 'right' — and can reason about how threshold placement shifts load onto or off of the human queue.",
    },
    {
      key: "latency-tiers",
      title: "Sync-block vs. async-check by severity",
      weight: 20,
      criteria:
        "The design distinguishes a narrow class of content blocked synchronously before display from the bulk checked asynchronously just after posting, keeping the posting path fast while still gating the most egregious material — and the candidate can justify which content warrants paying the inline latency and how those cases are cheaply identified (e.g. hash/known-bad matching).",
    },
    {
      key: "review-loop",
      title: "Reviewer prioritization, appeals & feedback loop",
      weight: 25,
      criteria:
        "Scarce human reviewers are allocated by priority (severity, reach/virality, harm, appeals) rather than FIFO, human decisions feed back as labels to retrain/recalibrate the classifiers, and appeals are a first-class re-review path that can overturn machine actions. Candidate closes the loop: human judgments both resolve cases and improve the automation.",
    },
  ],
  seniorAdditions: [
    "Reach-aware prioritization: score content by predicted virality so a post about to explode is reviewed before it spreads, not after",
    "Reviewer quality controls — inter-rater agreement, golden/audit items, and calibration — since noisy labels poison the retraining loop",
    "Adversarial robustness against evasion (leetspeak, image perturbation, cropping, re-uploads) and hash-based matching for known-bad re-uploads",
    "Wellbeing and staffing for reviewers exposed to graphic content, and regional/policy/localization differences in what's actioned",
    "Auditability and transparency: per-decision logging, explanations for actioned users, and metrics on appeal-overturn rate as a classifier-error signal",
  ],
  followUps: [
    "Your classifier is 99% accurate. At a billion posts a day, how many wrong decisions is that, and what does it mean for your human review queue?",
    "You raise the auto-block threshold to reduce reviewer load. What gets worse, and for whom?",
    "A piece of content is borderline but is being shared 10,000 times a minute. How does it get prioritized relative to a borderline post nobody's seeing?",
    "A user appeals and turns out to be right. What should happen to just their case, and what should happen to your model?",
    "What must be true before you decide to block a category of content synchronously, given it adds latency to every post?",
  ],
};
