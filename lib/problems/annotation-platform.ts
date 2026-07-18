import type { Problem } from "./types";

export const annotationPlatform: Problem = {
  id: "annotation-platform",
  title: "Design a human annotation platform",
  blurb:
    "Turn a crowd of unreliable, disagreeing, sometimes-adversarial human raters into a firehose of clean labeled data — the quality of the output is the whole problem, not the plumbing.",
  prompt:
    "Design the platform that produces the human-labeled data used to train and align models. Tasks come in — classify this text, or pick which of two model responses is better — and get routed to a large pool of human raters who submit labels and preferences. The output is a stream of high-quality labeled data that goes into training. The catch is that the humans are unreliable: they disagree with each other, they make mistakes, and some are lazy or actively gaming you for pay. Walk me through how a task gets from ingestion to a trusted final label, and how the system knows which of its own labels to trust.",
  requirements: [
    "Ingest labeling tasks (classification, ranking, pairwise preference between two model responses) and route them to appropriate raters",
    "Collect labels from multiple raters and produce a single trusted answer per task, plus a confidence in that answer",
    "Continuously measure the quality of individual raters and of the aggregate labels, and act on those measurements",
    "Resolve disagreements between raters and escalate the ones that can't be resolved automatically",
    "Emit a clean, versioned stream of labeled/preference data suitable for training, at throughput and cost that scale",
    "The hard part: the labelers are the measurement instrument and they are noisy and sometimes adversarial, so the system must estimate label quality it can never directly observe — with no ground truth for most tasks",
  ],
  scale:
    "Tens of thousands of raters of widely varying skill; millions of tasks per day; each task may need 3–7 independent judgments for consensus; raters are paid per task so cost scales with redundancy; ground-truth 'gold' answers exist for well under 1% of tasks; label latency ranges from seconds (simple classification) to expert review taking hours",
  referenceArchitecture:
    "Tasks land in an ingestion service that normalizes them into a common shape (a unit of work with a type, the payload, a required qualification, and a target number of judgments) and enqueues them. A routing/assignment service hands units to raters — but the interesting decision is *which* rater: raters carry a skill/qualification profile per task type and a running reliability score, and routing balances throughput against quality by preferring qualified reliable raters for hard/high-value tasks while still exploring newer raters to keep the pool growing and unbiased. Crucially, the same task is dispatched to N independent raters (replication), and no rater should see another's answer before submitting, or you get herding. The core of the system is the quality layer, which runs on two mechanisms working together: (1) gold/honeypot tasks — units whose correct answer is known, seeded invisibly into the normal stream at some rate, so every rater is continuously and covertly measured against ground truth; a rater's gold accuracy drives their reliability score, gates their qualifications, and can suspend them. (2) inter-rater agreement — because most tasks have no gold answer, the system estimates label quality from how well raters agree with each other, correcting for chance (e.g. Cohen's/Fleiss' kappa) and, better, jointly estimating each rater's reliability and each task's true label from the pattern of agreement itself (a Dawid–Skene / EM-style latent-label model), rather than a naive majority vote that treats a spammer's vote equally. Aggregation then produces the final label as a reliability-*weighted* consensus, with a confidence derived from how strongly the weighted votes concentrate. Disagreement handling is a first-class path: when weighted votes are split or confidence is below threshold, the unit is adjudicated — routed to more raters, to a higher-qualified tier, or escalated to an expert reviewer whose verdict is authoritative and itself becomes gold. The clean side of the house is a data pipeline that versions accepted labels, records provenance (who labeled it, agreement level, confidence, model/prompt version for preference data) and feeds the training set — plus a feedback loop where model-generated candidate responses are the very tasks being ranked, closing the RLHF loop. Capacity: at millions of tasks/day with, say, 4× replication plus ~5% gold overhead, that's tens of millions of human judgments/day, so cost is dominated by redundancy — a senior tunes N *down* on tasks the model is already confident about and *up* on ambiguous/high-value ones (active learning / dynamic redundancy) rather than paying for a flat 5× everywhere. Equally valid variants: a pure Bayesian truth-inference model vs. EM; a trust/reputation tier system vs. continuous scoring; consensus-by-review (a second rater audits a first) vs. parallel replication; or a bandit-style router that treats rater assignment as explore/exploit. What must be present is measured quality (gold + agreement), reliability-weighted aggregation, and a real adjudication path — not a majority vote over a job queue.",
  rubric: [
    {
      key: "quality-measurement",
      title: "Measuring label & rater quality",
      weight: 40,
      criteria:
        "Treats the noisy, sometimes-adversarial rater as the central problem and builds explicit measurement rather than trusting submissions. Uses ground-truth probes (gold/honeypot tasks seeded into the stream) to score raters against known answers, AND uses inter-rater agreement to estimate quality where no ground truth exists — recognizing these solve different halves of the problem (gold catches an individual bad rater; agreement estimates quality at scale with no answer key). A great answer knows that raw agreement must be corrected for chance and that a spammer or a systematically-biased rater can defeat naive majority vote, so quality and the true label should be estimated jointly (reliability-weighted / latent-label inference) rather than one-rater-one-vote; it also reasons about what it can't observe — that a hard task and a lazy rater both produce disagreement, and how to tell them apart. An adequate answer collects multiple labels and takes the majority; a failing one assumes submitted labels are correct.",
    },
    {
      key: "aggregation-adjudication",
      title: "Consensus & disagreement resolution",
      weight: 25,
      criteria:
        "Produces a single trusted answer per task from multiple noisy judgments, weighting raters by measured reliability rather than counting votes equally, and attaches a calibrated confidence to that answer. Disagreement is a designed-for path, not an error: when votes are split or confidence is low the task is escalated — more raters, a higher-skill tier, or an authoritative expert/adjudicator — and the design says when to stop paying for more opinions vs. accept-or-discard. A strong answer makes expert verdicts flow back as new gold, and separates 'the task is genuinely ambiguous' from 'the raters are bad' as different outcomes. Weaker answers hard-tie-break by majority with no confidence and no escalation.",
    },
    {
      key: "routing-qualification",
      title: "Task routing & rater qualification",
      weight: 20,
      criteria:
        "Matches tasks to raters by skill/qualification and reliability instead of first-available, and consciously trades throughput against quality — reserving hard or high-value work for proven raters while still routing to newer raters enough to grow and calibrate the pool. Guards against the biases that wreck label quality: independence between the replicated raters on a task (no seeing each other's answers, no one rater dominating a batch), and avoiding a feedback loop where only a few raters ever get qualified. A strong answer frames assignment as explore/exploit or active learning; an adequate one just distributes tasks to whoever is free.",
    },
    {
      key: "throughput-pipeline",
      title: "Throughput, cost & the training data loop",
      weight: 15,
      criteria:
        "Capacity math ties tasks/day, replication factor, and gold overhead to a believable volume of human judgments and a cost, and treats redundancy as the primary cost lever — spending more judgments on ambiguous/high-value tasks and fewer where confidence is already high, rather than a flat N everywhere. The clean output is versioned with provenance (who, agreement, confidence, model/prompt version for preference data) so a bad batch can be traced and pulled, and the design closes the loop: model outputs become the tasks being rated, feeding training. A senior reasons in dollars-per-trusted-label; a weaker answer describes a durable queue and a database with no cost or provenance thinking.",
    },
  ],
  seniorAdditions: [
    "Dynamic redundancy / active learning: allocate more raters to tasks where current confidence is low or model-vs-human disagreement is high, and fewer where the answer is already clear — spending the label budget where it moves training most",
    "Jointly estimating rater reliability and true labels (Dawid–Skene / EM or a Bayesian truth-inference model) and detecting not just random error but systematic bias and collusion between raters",
    "Rater lifecycle as a control system: onboarding qualification tests, continuous covert gold, drift detection when a good rater degrades, graduated consequences (retrain, downweight, suspend) and fraud/collusion detection distinct from honest error",
    "Calibrating confidence so a stated 0.9 label is right ~90% of the time, and setting per-consumer quality SLAs (training set A tolerates more noise than eval set B) that drive different replication and thresholds",
    "Treating the platform as the RLHF data engine: pairwise preferences with position/verbosity-bias controls, feeding a reward model, and using reward-model disagreement to pick which new comparisons humans should see next",
  ],
  followUps: [
    "Most of your tasks have no ground-truth answer. How do you know whether a label is any good, and how confident are you in that judgment?",
    "A rater agrees with the consensus 95% of the time but is actually just always picking the longer response. How does your system catch a systematically-biased rater that majority vote rewards?",
    "Five raters split 3–2 on a preference task. Walk me through exactly what happens next, and how you decide whether it's an ambiguous task or a bad panel.",
    "You're paying per judgment. Where do you spend a 4th and 5th rater, and where do you cut to 1, without hurting the training data?",
    "New raters have no track record, so you can't route hard tasks to them — but if you never do, they never qualify. How do you break that loop without polluting your labels?",
  ],
};
