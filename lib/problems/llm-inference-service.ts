import type { Problem } from "./types";

export const llmInferenceService: Problem = {
  id: "llm-inference-service",
  title: "Design an LLM inference service (like the OpenAI playground)",
  blurb:
    "Keep a scarce, expensive GPU fleet saturated while streaming variable-length generations to thousands of callers at once.",
  prompt:
    "Design the backend that serves text completions from a large language model, like the OpenAI playground or an API endpoint. A client sends a prompt and streams back generated tokens one at a time until the model stops. It's backed by a fleet of expensive GPUs, callers authenticate with an API key, and you charge per token. Walk me through how a request goes from the API edge to a GPU and back, and how you keep those GPUs busy.",
  requirements: [
    "Accept a prompt and stream generated tokens back incrementally as they're produced",
    "Serve many concurrent requests whose generation lengths vary from a few tokens to thousands",
    "Enforce per-API-key rate limits and token quotas, and reject/queue over-limit callers",
    "Keep the GPU fleet — the dominant cost — as close to fully utilized as possible",
    "The hard part: generations are stateful and multi-second, and GPUs are scarce and expensive, so naive one-request-per-GPU serving wastes almost all the hardware",
  ],
  scale:
    "Thousands of concurrent streaming requests; generations take seconds to tens of seconds; a single model replica needs many GPUs (tens of GB of weights); GPUs cost tens of thousands of dollars each and are supply-constrained",
  referenceArchitecture:
    "An API gateway terminates TLS, authenticates the key, and checks rate-limit/quota counters (a shared fast counter store) before admitting the request onto a queue. Inference workers each hold model weights resident in GPU memory and pull work from the queue. The core move is continuous (in-flight) batching: rather than run one request at a time, the worker runs many sequences through the model together and, on every decoding step, swaps finished sequences out and newly-admitted ones in — so a 2000-token generation doesn't hold the batch hostage and the GPU stays saturated. Generation is two phases with very different profiles: a compute-bound prefill of the prompt, then memory-bandwidth-bound decode one token at a time, where each sequence's KV-cache grows and must live in GPU memory; KV-cache capacity, not FLOPs, is usually the real limit on batch size, so paged/block KV allocation lets you pack more concurrent sequences. Each generated token is streamed back over a long-lived connection (SSE/websocket/gRPC stream). Capacity: if a replica sustains, say, a few thousand tokens/sec aggregate across its batch, then thousands of concurrent multi-second streams require many replicas, and utilization is dominated by how full the average batch is — an idle GPU is pure burned money. Autoscaling reacts to queue depth/latency, but scale-up is slow (weights take minutes to load) and the fleet is capped by hardware supply, so admission control and queueing absorb spikes. Equally valid: disaggregating prefill and decode onto separate pools; speculative decoding to raise tokens/sec; multi-tenant LoRA adapters over a shared base; or a scheduler that batches by sequence length. The framework specifics (vLLM/TensorRT-LLM/TGI) are interchangeable — what matters is continuous batching, KV-cache-aware admission, and streaming lifecycle.",
  rubric: [
    {
      key: "batching-utilization",
      title: "GPU throughput: batching & KV-cache",
      weight: 35,
      criteria:
        "Recognizes that serving one request per GPU wastes the hardware and that concurrent requests must share each forward pass. Treats variable, unpredictable generation length as the central problem — so the batch is refilled continuously as sequences finish rather than fixed per batch — and identifies the true capacity limit as per-sequence state (KV-cache) memory, not raw compute. A great answer distinguishes the compute-bound prompt phase from the memory-bound per-token phase and explains how that shapes batch composition; an adequate one just says 'batch requests together'.",
    },
    {
      key: "streaming-lifecycle",
      title: "Streaming request lifecycle",
      weight: 15,
      criteria:
        "Tokens flow back incrementally over a long-lived connection instead of one response at the end, and the design accounts for what that costs: many simultaneous open connections, cancellation/disconnect freeing GPU work mid-generation, and backpressure when a client reads slower than the model generates. A strong answer separates time-to-first-token (queue wait + prefill) from inter-token latency as distinct, separately-tuned SLOs, and handles the abandoned-stream case rather than assuming every generation runs to completion.",
    },
    {
      key: "admission-fairness",
      title: "Admission control, quotas & fairness",
      weight: 25,
      criteria:
        "Per-key rate limits and token quotas are enforced before work reaches a GPU, using a shared counter that holds across many gateway instances. Under overload the system queues or sheds rather than degrading everyone, and no single heavy caller can starve others — some notion of fair scheduling or per-tenant isolation. A strong answer reasons about queue-wait as part of latency and why admission control, not just autoscaling, is the real defense when GPUs are supply-capped.",
    },
    {
      key: "capacity-autoscaling",
      title: "Capacity & autoscaling economics",
      weight: 25,
      criteria:
        "Capacity math ties concurrent streams and per-replica token throughput to a believable replica count, and treats idle GPU time as the primary cost to minimize. Scaling signals track queue depth/latency rather than CPU, and the answer acknowledges that scale-up is slow (weights take minutes to load) and bounded by hardware supply — so warm pools, over-provisioning, or graceful shedding cover the gap. Separates a senior who reasons in dollars-per-token from someone who just says 'add more GPUs'.",
    },
  ],
  seniorAdditions: [
    "Disaggregating the compute-bound prefill phase from the memory-bound decode phase onto separate GPU pools so each scales and batches independently",
    "Speculative decoding or a smaller draft model to raise tokens/sec per GPU without adding hardware",
    "Prefix/KV cache reuse across requests that share a system prompt, and multi-tenant LoRA adapters served over one shared base model",
    "Priority tiers (interactive vs batch) with distinct latency SLOs and separate queues, plus SLO-aware admission that rejects early rather than letting the queue grow unbounded",
    "Detailed cost accounting: dollars per million tokens by model, utilization dashboards, and routing to quantized/smaller models when quality budget allows",
  ],
  followUps: [
    "One request generates 4000 tokens while a hundred others want 50 — how does your batching keep those short requests fast?",
    "A client opens a stream and disconnects after two tokens. What happens to the GPU work, the KV-cache, and their quota?",
    "Your GPUs are 40% utilized but latency is bad. What's the likely cause and how do you diagnose it?",
    "Demand doubles in five minutes but you can't get more GPUs today. What does the service do?",
    "Where does per-request KV-cache memory come from, and what happens when concurrent sequences don't all fit in GPU memory at once?",
  ],
};
