import type { Problem } from "./types";

export const trainingDataPipeline: Problem = {
  id: "training-data-pipeline",
  title: "Design a training-data curation pipeline",
  blurb:
    "Turn petabytes of raw crawled documents into a clean, deduplicated, uncontaminated training set — where the all-pairs work that finds duplicates is quadratic and the mistakes are silent.",
  prompt:
    "You have petabytes of raw text already collected — web crawls, code, books, forums, the usual mix — sitting in object storage as billions of documents. Your job is the pipeline that turns that raw pile into a dataset a foundation model can actually train on: deduplicated, quality-filtered, with benchmark data scrubbed out, then tokenized and sharded so training jobs can stream it efficiently. Assume the crawling is somebody else's problem and the raw documents just arrive. Walk me through how a document goes from that raw pile to a training shard, and be specific about what happens at this scale.",
  requirements: [
    "Ingest billions of raw documents from object storage and produce a tokenized, sharded dataset ready for efficient shuffled reads during training",
    "Remove both exact duplicates and near-duplicates (same content with small edits or boilerplate differences) across the entire corpus",
    "Filter out boilerplate, spam, and machine-generated junk without a human reviewing each document",
    "Remove test/benchmark data that has leaked into the corpus so downstream evaluation isn't compromised",
    "Produce a versioned, reproducible dataset with provenance: what source documents (and licenses) went in, so a dataset version can be audited and rebuilt",
    "The hard part: finding near-duplicates means comparing documents against each other, which is quadratic across billions of documents — and the correctness failures (contamination, over-aggressive filtering) are silent, showing up only later as inflated eval numbers or a skewed model",
  ],
  scale:
    "Petabytes of raw input; billions to tens of billions of documents; the output is a smaller curated corpus of trillions of tokens split into thousands of shards; a single full pass over the corpus takes hours-to-days on a large cluster and costs real money, so re-running the whole thing casually is not an option",
  referenceArchitecture:
    "The pipeline is a staged, resumable batch system over a distributed data engine (e.g. Spark/Flink/Ray or a custom MapReduce), reading raw documents from object storage and materializing each stage's output back to storage so stages are idempotent and restartable rather than one monolithic job. Stage one is normalization and cheap per-document filtering — language ID, length/encoding checks, boilerplate stripping, heuristic junk rejection — which is embarrassingly parallel and shrinks the corpus before the expensive work. Then deduplication, the workhorse: exact dedup is a hash-and-group (content hash, keep one), but near-dup is the scaling problem, because comparing all pairs of billions of documents is quadratic and impossible. The standard move is a locality-sensitive scheme: compute a MinHash signature per document (shingling the text into n-grams, min-hashing to a fixed-size signature that estimates Jaccard similarity), band the signatures with LSH so only documents that collide in some band are ever compared, then verify candidates and cluster/remove. This is a massive shuffle — signatures for billions of documents must be grouped — and it doesn't respect shard boundaries, so it's inherently a global operation, not per-partition. The LSH banding parameters set the similarity threshold and trade recall (missed dupes) against precision (false collisions) against cost. Substring/suffix-array dedup is an alternative that removes repeated spans rather than whole documents. Quality filtering runs as automated scoring — a lightweight learned classifier and/or perplexity against a reference corpus — with tunable thresholds; because too-strict filtering biases the data distribution and too-loose poisons the model, the thresholds are audited by sampling what gets dropped. Decontamination removes documents/spans that overlap known evaluation benchmarks: the benchmark set is a first-class, versioned input, and overlap is detected by exact and n-gram/substring match so paraphrased contamination is at least partially caught; getting this wrong is silent, inflating eval scores while the model effectively memorizes the test. Finally the surviving text is tokenized (with a tokenizer whose vocabulary is itself trained on a corpus sample) and written into thousands of fixed-size shards sized for efficient, shuffled sequential reads by training jobs. Every dataset build is versioned: the same raw inputs plus the same config and code produce the same dataset, and lineage records which source documents and licenses fed each shard for audit and reproducibility. Equally valid variations: SimHash instead of MinHash; document-level vs span-level dedup; a model-based quality filter vs classifier-vs-reference-corpus scoring; doing filtering before vs after dedup (order changes cost); and streaming vs full-batch rebuilds. What matters is sub-quadratic near-dup at scale, decontamination as a correctness concern, and a reproducible, provenance-tracked output — not the specific engine or hash family.",
  rubric: [
    {
      key: "dedup-at-scale",
      title: "Deduplication at scale",
      weight: 35,
      criteria:
        "Recognizes that duplicates — both exact and near-duplicate — are pervasive in web-scale corpora, that they hurt the model (memorization, over-weighting repeated text) and waste training compute, so dedup is central to curation rather than a cleanup afterthought. Critically, treats near-dup as the scaling bottleneck: comparing all pairs across billions of documents is quadratic and infeasible, so a strong answer reaches for a sub-quadratic, locality-sensitive approach (e.g. MinHash + LSH banding, SimHash, or suffix-array substring dedup) and can explain why it makes the problem tractable. A great answer reasons about the precision/recall tradeoff set by the LSH threshold, treats the signature grouping as a massive global shuffle that doesn't respect shard boundaries, and distinguishes document-level from span-level dedup; an adequate one handles exact dupes by hashing and hand-waves near-dup as 'compare similarity' without confronting the quadratic cost.",
    },
    {
      key: "decontamination",
      title: "Decontamination of eval data",
      weight: 22,
      criteria:
        "Recognizes that benchmark/test data leaks into web crawls and must be removed from training, or downstream evaluation is compromised — and frames this as a correctness property, not a quality one: get it wrong and it's silent, the model looks great on evals while effectively memorizing the test set. Removes documents or spans overlapping known benchmark sets (e.g. exact and n-gram/substring overlap), treats the benchmark set as a first-class versioned input, and reasons about the gap between exact-match and paraphrased contamination and about false positives discarding legitimate data. A senior notes you can't decontaminate against benchmarks you don't yet know about and can explain the mechanism by which contamination inflates scores; a weak answer never raises contamination at all.",
    },
    {
      key: "quality-filtering",
      title: "Quality filtering without a human per doc",
      weight: 18,
      criteria:
        "Separates usable text from boilerplate, spam, machine-generated junk, and near-empty pages across billions of documents with no human reviewing each one — so filtering is automated and cheap per document, combining heuristics with learned scoring (e.g. a lightweight quality classifier or perplexity against a reference corpus). A strong answer treats filter aggressiveness as a real tradeoff — too strict discards good data and skews the distribution, too loose poisons the model — so thresholds are tunable and audited by sampling what gets dropped, and worries that the classifier can encode bias about what 'good' text is. An adequate answer lists regex/heuristic rules and stops there, with no notion of measuring or tuning what the filter throws away.",
    },
    {
      key: "pipeline-provenance",
      title: "Pipeline scale, tokenization & reproducibility",
      weight: 25,
      criteria:
        "Treats the system as a staged, petabyte-scale batch pipeline with real dependencies rather than a single ETL job: knows some stages are embarrassingly parallel while dedup must see the whole corpus, that a full pass over petabytes is expensive so intermediate outputs are materialized/checkpointed and stages are idempotent and resumable, and orders stages to minimize cost (cheap filtering before expensive global dedup). Ends with text tokenized and written into shards sized for efficient shuffled training reads, and reasons about tokenizer-vocabulary-vs-corpus coupling. A strong answer makes the dataset versioned and reproducible — same inputs plus config plus code yield the same dataset — with lineage/provenance tracking which source documents and licenses went in, for audit and rebuild; an adequate one describes a linear job with no versioning, no lineage, and no account of what re-running actually costs.",
    },
  ],
  seniorAdditions: [
    "Reasoning about stage ordering as a cost-optimization problem — filter cheaply before the expensive global dedup shuffle, and quantify how much data each stage removes so the quadratic-ish work runs on the smallest possible corpus",
    "Treating dedup granularity as a design choice: whole-document vs repeated-span/substring removal, and what each does to model quality and to the distribution of what survives",
    "Measuring the pipeline's own effects — sampling dropped documents, tracking corpus-distribution drift after filtering, and catching that aggressive filtering can silently bias the model rather than just shrink the data",
    "Making dataset versions truly reproducible and auditable: pinned config + code + input manifests, content-addressed intermediates, and lineage detailed enough to answer 'was this licensed document in the v3 dataset?'",
    "Planning for incremental rebuilds — new crawl data arrives continuously, and re-deduplicating and re-decontaminating against the existing corpus without a full from-scratch pass is its own hard problem",
  ],
  followUps: [
    "Comparing every document against every other to find near-duplicates is quadratic across ten billion documents. Concretely, how do you avoid the all-pairs comparison, and what do you give up by doing so?",
    "How do you keep benchmark and eval data out of the training set, and how would you even know if some leaked through? What does contamination do to your reported numbers?",
    "Your near-dup detection has a similarity threshold. Turn it up and turn it down — what breaks in each direction, and how do you pick the setting?",
    "A new petabyte of crawled data arrives next week. Do you rebuild the whole dataset from scratch, and if not, how do you dedup and decontaminate the new data against everything already in the corpus?",
    "Six months from now someone asks whether a specific copyrighted document was in the dataset a particular model was trained on. Can your pipeline answer that, and what did you have to build up front to make it answerable?",
  ],
};
