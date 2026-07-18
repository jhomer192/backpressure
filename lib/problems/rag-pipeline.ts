import type { Problem } from "./types";

export const ragPipeline: Problem = {
  id: "rag-pipeline",
  title: "Design a retrieval-augmented generation (RAG) system",
  blurb:
    "Answer questions from a large, constantly-changing corpus — and make the answer provably faithful to what you retrieved, not to what the model already believed.",
  prompt:
    "Design a question-answering system over a company's own knowledge — docs, wikis, and support tickets. A user asks a natural-language question; the system finds the relevant passages, gives them to a language model, and returns an answer with citations back to the source. The corpus is large and changes all day as people edit pages and file tickets. Walk me through how a question becomes a grounded, cited answer, how the corpus gets indexed and stays current, and how you'd know whether the answers are actually any good.",
  requirements: [
    "Turn a natural-language question into an answer grounded in retrieved passages, with citations back to the specific sources used",
    "Ingest and index a large corpus of mixed-format documents, and keep the index current as documents are added, edited, and deleted throughout the day",
    "Retrieve the passages most likely to answer the question, not merely the ones most textually similar to it",
    "When the retrieved evidence is weak or absent, say so or refuse rather than answering from the model's parametric memory",
    "Have a defensible way to measure answer quality — both offline before shipping a change and online in production",
    "The hard part: the model will happily produce a fluent, confident answer whether or not the retrieved context supports it, so the whole design has to force the answer to depend on — and be traceable to — the evidence, over a corpus that never stops changing",
  ],
  scale:
    "Tens of millions of documents that chunk into hundreds of millions of passages; thousands to tens of thousands of document edits/creations/deletions per day; interactive latency budget of a couple of seconds end-to-end for the whole retrieve-then-generate round trip; context window that fits only a handful to a few dozen passages, far fewer than retrieval surfaces",
  referenceArchitecture:
    "Two loops that meet at the index. The ingestion loop watches the corpus (change feed / webhooks / periodic crawl), and for each changed document: parses it out of its native format, splits it into chunks sized to be self-contained but small enough to pack several into a prompt (structure-aware splitting on headings/sections beats fixed 512-token windows, and carrying section titles or a short parent summary into each chunk fights the 'lost context' problem), embeds each chunk with an embedding model, and upserts the vectors plus the original text and metadata (source id, permissions, timestamp, version) into the stores. Treat the vector index itself as a black box (its ANN internals are their own problem) — what matters here is that ingestion is incremental and idempotent: an edited document's old chunks must be deleted or superseded, not just have new ones added, or retrieval will surface stale passages forever. Deletes and permission changes must propagate promptly, because serving a deleted or now-forbidden passage is a correctness and security failure, not just staleness. The query loop: take the question, optionally rewrite/expand it (and resolve conversational context), then retrieve candidates two ways — dense/semantic (embed the query, ANN search) and lexical (keyword/BM25), because pure vector search misses exact names, error codes, and rare terms while lexical misses paraphrase; fuse the candidate lists. Then rerank the fused top-N (say 100) with a heavier cross-encoder that scores query-passage relevance directly, and keep only the top-k that fit the context budget. Assemble the prompt: instructions that pin the model to the provided passages, the passages with stable inline reference markers, and the question; generate; then parse the citations back to real passages and validate them. Grounding is the crux and needs defense in depth: instruct-and-cite is necessary but not sufficient because the model can still cite loosely or smuggle in outside facts, so strong designs verify — check that cited spans exist and that claims are entailed by the cited passages (a smaller NLI/verifier model or a second LLM pass), and route to an explicit 'I don't have enough information' path when the top reranked score is below threshold or verification fails, rather than letting the model paper over a weak retrieval. Capacity: hundreds of millions of passages is a large but standard vector index; the latency budget is spent mostly on rerank + generation, so k and rerank-N are the tuning knobs that trade quality for the couple-of-seconds SLO. Evaluation is a first-class subsystem, not an afterthought: offline, hold out a labeled set and measure retrieval (recall@k, MRR/nDCG) separately from generation (faithfulness/groundedness, answer correctness, citation precision) so you can tell whether a regression came from retrieval or generation; online, log every question→retrieved-set→answer→citations, watch refusal rate, thumbs/edit signals, and click-through on citations, and gate changes behind A/Bs. Equally valid variations: skipping the separate reranker if a strong single retriever suffices; multi-hop/iterative retrieval for questions that need chaining; GraphRAG or structured retrieval when relationships matter; long-context 'stuff everything' when the corpus per query is small; and fine-tuning the embedding model on in-domain queries instead of leaning entirely on reranking. What must not vary: incremental correct ingestion, hybrid retrieval + relevance-aware selection into a fixed budget, grounding with verifiable citations and a real refusal path, and separable offline+online evaluation.",
  rubric: [
    {
      key: "retrieval-quality",
      title: "Retrieval quality & context selection",
      weight: 30,
      criteria:
        "Gets the right passages in front of the model, not just the textually-nearest ones. Recognizes that pure semantic similarity misses exact identifiers (names, error codes, rare terms) while pure keyword matching misses paraphrase, so candidates come from both lexical and semantic retrieval and are fused. Treats the small context budget as a hard constraint that retrieval must be selected down to — surfacing many candidates then narrowing to the few most-relevant that fit, by any relevance-aware second pass (e.g. a cross-encoder reranker), rather than dumping top-k vector hits into the prompt. A great answer separates 'did we retrieve the answer at all' (recall) from 'did we put it near the top' (precision/ranking) and tunes k against the latency and grounding budgets; an adequate one just says 'embed the query and take the top 5'. Treats the vector index as a component, not the whole problem.",
    },
    {
      key: "grounding-faithfulness",
      title: "Grounding, citation & refusal",
      weight: 30,
      criteria:
        "Forces the answer to depend on the retrieved evidence and makes that dependence checkable. Understands that instructing the model to 'only use the context' is necessary but not sufficient — a fluent, confident, wrong answer is the default failure mode — so the design verifies rather than trusts: citations resolve to real retrieved passages, and claims are checked as actually supported by what's cited (by any mechanism, e.g. an entailment/verifier pass or requiring quote-level attribution). Crucially, there is a real 'not enough evidence' path — the system refuses or hedges when the top evidence is weak or absent instead of falling back to the model's parametric memory. A strong answer reasons about the precision/refusal trade-off (over-refusing is also a failure) and about attribution granularity; a weak one assumes citations are trustworthy because the prompt asked for them.",
    },
    {
      key: "ingestion-freshness",
      title: "Ingestion, chunking & freshness",
      weight: 20,
      criteria:
        "Keeps the index a correct, current mirror of a corpus that changes all day. Ingestion is incremental and idempotent: an edited document's stale chunks are superseded or removed rather than left to accumulate, and deletes and permission changes propagate promptly — serving a deleted or now-forbidden passage is a correctness/security failure, not mere staleness. Chunking is treated as a real design decision with consequences downstream (self-contained units that preserve enough surrounding context to be interpretable, versus tiny windows that retrieve well but read out of context), not a fixed token count chosen at random. A strong answer names the freshness lag it's willing to tolerate and how re-embedding cost scales with edit volume; a weak one describes a one-time batch index with no update story.",
    },
    {
      key: "evaluation",
      title: "Evaluation, offline & online",
      weight: 20,
      criteria:
        "Can actually tell whether answers are good and whether a change helped — the dimension that most separates a senior. Measures retrieval and generation as separable stages (so a regression can be localized to 'we stopped retrieving the passage' vs 'we retrieved it and answered wrong'), with concrete offline signals (e.g. recall@k / ranking metrics for retrieval; faithfulness, answer correctness, and citation precision for generation) against a held-out labeled set. Online, closes the loop with production signals — refusal rate, user thumbs/edits/follow-ups, citation click-through — and gates changes behind experiments rather than shipping on vibes. A great answer confronts that answer quality is expensive and subjective to label at scale and proposes a credible mix (human-labeled golden set plus model-graded eval with its own validation); a weak one says 'we'll check if the answers look good'.",
    },
  ],
  seniorAdditions: [
    "Query understanding as its own stage: rewriting/expanding the question, resolving conversational context into a standalone query, and routing (some questions need retrieval, some are chit-chat, some need a different index)",
    "Multi-hop / iterative retrieval for questions whose answer requires chaining evidence, with a stopping criterion so it doesn't loop forever",
    "Permission-aware retrieval that filters by the asking user's access at query time, so the same question returns different evidence to different people and never leaks a passage they can't see",
    "Caching layered by cost: embedding cache for unchanged chunks, retrieval cache for repeated queries, and awareness that answer caching is dangerous when the corpus underneath has moved",
    "Fine-tuning the embedding model on in-domain query/passage pairs instead of relying entirely on a reranker, and knowing when the reranker earns its latency versus when a stronger retriever makes it redundant",
    "A regression-tracking eval harness wired into CI so every change to chunking, prompts, models, or k is scored against the golden set before it ships",
  ],
  followUps: [
    "A user edits a wiki page to correct a fact. Ten minutes later someone asks about it and gets the old answer with a citation to the old text. Walk me through every place the stale version could still be living.",
    "Retrieval returns three passages that all look relevant but none actually contains the answer. What does your system produce, and how does it know not to just make something up?",
    "The model gives a great-sounding answer and cites passage 4 — but passage 4 doesn't actually say that. How do you catch this before the user sees it, and how do you measure how often it happens?",
    "Your offline eval says a new embedding model is better, but online thumbs-down went up after you shipped it. How is that possible and how do you debug it?",
    "Two users ask the identical question but one is an admin and one is a contractor. Should they get the same answer, and where in the pipeline does that get enforced?",
    "You can fit maybe 10 passages in the budget but retrieval surfaces 100 plausible ones. How do you decide which 10, and how do you know you chose well?",
  ],
};
