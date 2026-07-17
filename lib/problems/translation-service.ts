import type { Problem } from "./types";

export const translationService: Problem = {
  id: "translation-service",
  title: "Design a real-time translation service",
  blurb:
    "Serve neural translation at scale where common phrases are free and the model is the bottleneck.",
  prompt:
    "Design a real-time text translation service, like the API behind Google Translate. A client sends a chunk of text and a target language and gets back a translation, fast enough to feel interactive. It has to cover many language pairs, hold up under bursty traffic, and stay affordable even though the translation model itself is expensive to run. Design the serving system and the pipeline that keeps it fast and cheap.",
  requirements: [
    "Translate arbitrary text from a source language to a target language",
    "Auto-detect the source language when the caller doesn't supply it",
    "Interactive latency for short text (well under a second for a sentence)",
    "Broad language coverage across many pairs, including low-traffic ones",
    "Stay cost-efficient despite the model being the expensive component",
    "Constraint: ~50k translation requests/sec at peak, heavy skew toward a handful of popular language pairs and common phrases",
  ],
  scale:
    "~50k requests/sec peak, dozens of languages (hundreds of directed pairs), request sizes from a few words to a few paragraphs, strong popularity skew on both pairs and phrases",
  referenceArchitecture:
    "Requests hit an API gateway that authenticates, rate-limits, and routes. Language detection runs first (a small, cheap classifier) when the source isn't given, then the request is keyed by (source, target, normalized text). The expensive component is the neural translation model, served on accelerators behind an inference tier; the whole design exists to keep as much traffic as possible from reaching it. A cache sits in front keyed on the normalized (pair, text) tuple — because common phrases and short strings repeat heavily, a large fraction of traffic can be served from cache with no model call. Uncached requests go to a model-serving layer that batches many small requests together before a forward pass (dynamic/continuous batching) to keep the accelerators saturated, trading a few milliseconds of queueing for far higher throughput. Models are sharded by language family or pair so popular pairs get dedicated warm capacity while rare pairs share pooled or pivoted capacity (e.g. translate through an intermediate language) to avoid paying for idle hardware per obscure pair. Capacity: at 50k rps, even a high cache hit rate leaves thousands of model calls/sec, so batch size, sequence length, and accelerator count drive the cost model; autoscaling the inference tier on queue depth handles bursts. Latency budget is split: detection + cache lookup are sub-millisecond, and the model path is dominated by batching wait + inference, so batch windows are tuned against the interactive budget. Equally valid: a CDN/edge cache for the hottest phrases, quantized or distilled models for the common pairs with a larger model reserved for hard/long inputs, and streaming partial translations for long text.",
  rubric: [
    {
      key: "model-serving",
      title: "Model serving & batching",
      weight: 30,
      criteria:
        "The expensive inference step is served efficiently: many small requests are grouped so the accelerators stay saturated, and the candidate reasons explicitly about the throughput-vs-latency trade of waiting to fill a batch against the interactive budget. They show awareness that the model, not the plumbing, is the scarce resource and size capacity around forward-pass cost.",
    },
    {
      key: "caching",
      title: "Caching common work",
      weight: 25,
      criteria:
        "Repeated translations are served without re-invoking the model — a cache keyed on the normalized (pair, text) input exploits the heavy phrase/pair skew, and the candidate estimates a plausible hit rate and its effect on cost and load. They handle normalization (casing, whitespace, punctuation) so equivalent inputs collide, and reason about what is and isn't worth caching.",
    },
    {
      key: "latency-scale",
      title: "Latency & scaling under load",
      weight: 25,
      criteria:
        "The request path meets an interactive latency budget at the stated throughput: the budget is decomposed across detection, cache, batching wait, and inference, and the system scales horizontally with bursty traffic (autoscaling on queue depth or utilization). The candidate identifies where the tail latency comes from and how a burst degrades gracefully rather than collapsing.",
    },
    {
      key: "coverage-cost",
      title: "Language coverage & cost efficiency",
      weight: 20,
      criteria:
        "Broad coverage is achieved without paying for idle dedicated capacity per rare pair — popular pairs get warm capacity while long-tail pairs share pooled/pivoted/smaller-model capacity, and the candidate articulates the quality-vs-cost trade of those choices (pivoting through an intermediate language, distillation/quantization for common pairs, a bigger model only for hard inputs).",
    },
  ],
  seniorAdditions: [
    "Streaming partial translations for long inputs so perceived latency stays low",
    "Tiered models — a small/quantized model for easy common-pair traffic, escalating to a larger model only for long or low-confidence inputs",
    "Quality feedback loop: sampling outputs, human/back-translation evaluation, and per-pair quality dashboards feeding retraining",
    "Graceful degradation under overload — shed to cache-only or a cheaper model rather than dropping requests",
    "Handling formatting, placeholders, and markup so variables and tags survive translation intact",
  ],
  followUps: [
    "Walk me through exactly what happens to a request that is a cache miss. Where does the time go before the client sees a result?",
    "You batch to keep the accelerators busy, but batching adds wait. How do you pick the batch window, and what happens to p99 when traffic drops to a trickle?",
    "A rarely-used language pair gets one request every few minutes. How do you serve it without dedicating hardware to it?",
    "Your cache hit rate suddenly drops from 60% to 20%. What happens to the system, and what did you have in place for it?",
    "How would you support translating a 20-page document without making the user wait for the whole thing?",
  ],
};
