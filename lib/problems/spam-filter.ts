import type { Problem } from "./types";

export const spamFilter: Problem = {
  id: "spam-filter",
  title: "Design a spam filter",
  blurb:
    "Classifying billions of messages as spam or not in milliseconds — combining a learned model with hard rules, closing the feedback loop from user reports fast, and staying ahead of an adversary who adapts the moment you do.",
  prompt:
    "Design the spam-filtering system for a large messaging or email platform. Every incoming message must be classified as spam or legitimate (and possibly finer categories — phishing, promotions, malware) quickly enough not to delay delivery. The system learns from signals: user 'report spam' / 'not spam' actions, sender reputation, content, and engagement. Spammers actively adapt to whatever you deploy — changing wording, domains, and sending patterns to evade the filter — so the system has to keep up as attacks shift, ideally within hours, not with a monthly model retrain. Blocking a real message (false positive) is very costly; letting some spam through is tolerable.",
  requirements: [
    "Classify each incoming message as spam/not (and finer categories) fast enough not to delay delivery",
    "Extract features from content, sender, and behavior, and combine a learned model with fast deterministic rules/blocklists",
    "Incorporate user feedback (report spam / not spam) into the system with a short feedback loop",
    "Adapt to adversaries who change tactics to evade the filter, ideally within hours",
    "Keep false positives (blocking legitimate mail) very low while catching most spam",
  ],
  scale:
    "Billions of messages per day, single-digit-to-tens-of-ms classification budget per message so delivery isn't delayed, millions of user feedback signals per day, and an adversary actively probing and shifting tactics continuously",
  referenceArchitecture:
    "The system is a hybrid of a machine-learned classifier and fast deterministic rules, because each covers the other's weakness: rules and blocklists (known-bad sender IPs/domains, hash-matches of known spam campaigns, hard policy signatures) catch known attacks instantly and cheaply and give precise control, while a learned model generalizes to novel spam the rules haven't seen. On arrival, a feature-extraction layer computes signals from three broad families: content (tokens, URLs, embedded domains, attachments, language patterns), sender/network reputation (IP/domain/authentication like SPF/DKIM/DMARC, historical send behavior), and behavioral/engagement (send rate, recipient spread, how prior mail from this sender was received). A model scores each message and a decision layer combines model score with rule hits into an action — deliver, spam-folder, quarantine, or block — with thresholds tuned to the asymmetric cost: a false positive (losing a real message) is far worse than a false negative, so thresholds are conservative about blocking outright, preferring reversible actions (spam folder) over hard drops for uncertain cases. Classification is on the delivery path, so scoring must be a fast forward pass with precomputed/cached reputation lookups, kept within a few ms; heavy analysis (sandboxing attachments, deep URL crawling) runs asynchronously and can retroactively reclassify. The feedback loop is the heart of the design and must be SHORT: user 'report spam'/'not spam' actions, spam-trap/honeypot hits, and engagement are aggregated continuously and used to update the system quickly — refreshing sender-reputation scores and blocklists in near-real-time (minutes/hours) and retraining or online-updating the model frequently (hours/daily), not monthly. This fast loop is what makes adaptation to adversaries possible: because spam is an ADVERSARIAL problem where attackers observe your responses and mutate to evade (new domains, reworded content, image-only messages, snowshoe spreading across many IPs), a static model decays fast; defenses include frequent retraining on fresh labeled data, reputation systems that make it expensive to build up trusted sending identity, features robust to superficial mutation, and rapid rule deployment to shut down an active campaign the moment it's detected. Guardrails matter because the feedback signal itself is attackable: adversaries submit false reports or poison training data, so feedback is weighted by user trustworthiness and validated against traps. Capacity: billions/day (~tens of thousands/sec, spikier) with a few-ms budget means the online path is lightweight scoring + cache lookups scaled horizontally, while feature aggregation, reputation computation, and retraining run offline/nearline and publish fresh artifacts the online path reads. Equally valid: gradient-boosted trees vs neural models vs ensembles, per-user vs global models, greylisting and rate-based defenses; the non-negotiables are the model+rules hybrid, cost-asymmetric thresholds favoring low false positives, a fast closed feedback loop, and explicit treatment of adversarial adaptation (including poisoning of the feedback signal).",
  rubric: [
    {
      key: "hybrid-classification",
      title: "Model + rules hybrid & feature extraction",
      weight: 25,
      criteria:
        "Combines a learned classifier with fast deterministic rules/blocklists/reputation, and the candidate can say why each is needed — rules catch known attacks instantly and give precise control, the model generalizes to novel spam — drawing features from content, sender/network reputation, and behavior rather than content alone.",
    },
    {
      key: "feedback-loop",
      title: "Fast closed feedback loop",
      weight: 25,
      criteria:
        "User report-spam/not-spam signals, traps, and engagement are continuously aggregated and used to update the system on a short timescale (reputation/blocklists in near-real-time, model refreshed in hours/daily, not monthly). Candidate treats the loop's LATENCY as the point — fresh labels flowing back quickly — and separates the lightweight online scoring path from offline/nearline aggregation and retraining.",
    },
    {
      key: "adversarial",
      title: "Adversarial adaptation",
      weight: 25,
      criteria:
        "The candidate frames spam as an adversary that observes and evades, so any static filter decays, and designs for it: frequent retraining on fresh data, reputation systems that make trusted identity costly to fabricate, features robust to superficial mutation, and rapid rule deployment against active campaigns — plus awareness that the feedback signal itself is attackable (false reports / label poisoning) and must be trust-weighted/validated.",
    },
    {
      key: "cost-asymmetry-latency",
      title: "False-positive cost & inline latency",
      weight: 25,
      criteria:
        "Decision thresholds reflect that blocking a legitimate message is far costlier than missing spam — conservative about hard blocks, preferring reversible actions (spam folder/quarantine) for uncertain cases — and classification fits the inline delivery budget as a fast scored path (cached reputation lookups, forward pass) with heavy analysis pushed async and allowed to reclassify retroactively.",
    },
  ],
  seniorAdditions: [
    "A trust/reputation economy that makes it expensive for an attacker to warm up a credible sending identity, blunting throwaway-domain and snowshoe attacks",
    "Defenses against feedback poisoning: weighting reports by user trust, spam-trap corroboration, and anomaly detection on sudden report spikes",
    "Async deep analysis (URL detonation, attachment sandboxing) that can retroactively reclassify and pull already-delivered messages",
    "Per-segment / personalized thresholds (one user's newsletter is another's spam) without maintaining a fully separate model per user",
    "Monitoring for model decay and drift as an early-warning that an attacker has found an evasion, with fast rollback/rule-patch response",
  ],
  followUps: [
    "A spam campaign starts at 2am with wording your model has never seen. How does your system catch and shut it down before a monthly retrain would even notice?",
    "Why is blocking one real message worse than letting ten spam messages through, and how does that show up in your thresholds?",
    "Spammers start submitting fake 'not spam' reports on their own messages to train your filter to allow them. What happens, and how do you defend?",
    "You can spend at most a few milliseconds per message inline. Where does the expensive analysis go, and what can it still do after the message is delivered?",
    "Your catch rate slowly drops over two weeks with no code change. What's most likely happening, and what do you do?",
  ],
};
