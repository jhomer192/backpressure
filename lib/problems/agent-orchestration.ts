import type { Problem } from "./types";

export const agentOrchestration: Problem = {
  id: "agent-orchestration",
  title: "Design an LLM agent orchestration service",
  blurb:
    "Run tens of thousands of autonomous multi-step agents that each loop for minutes to hours — surviving crashes mid-run without re-executing the tool calls that already had side effects.",
  prompt:
    "Design the backend that runs autonomous LLM agents. A caller kicks off an agent run with a goal; the service then loops on its behalf — it calls a model, the model asks to invoke a tool (search the web, run code, hit an internal API, send an email), the service executes that tool, feeds the result back to the model, and repeats until the model decides it's done. A single run can take anywhere from seconds to hours and span dozens or hundreds of these steps, the tools reach out to real external systems, and you're running a huge number of these runs at the same time. Treat the model itself as a black-box endpoint you call. Walk me through the lifecycle of one run — how you drive the loop, execute the tools, and keep it all from falling over.",
  requirements: [
    "Start, drive, and complete a multi-step agent loop: model call → tool request → tool execution → feed result back → repeat until the agent finishes",
    "Execute tools that touch external/untrusted systems safely — with isolation, timeouts, and resource limits — and handle tool failures and retries",
    "Bound each run so it can't loop forever or run up unbounded cost, and support cancellation and human approval before dangerous actions",
    "Make a running agent's progress observable: what step it's on, what tools it called, why it made each decision",
    "The hard part: a run is a long-lived, stateful workflow that outlives any single process, so it must survive a worker crash or deploy mid-run and resume exactly where it left off — without re-issuing tool calls whose side effects already happened",
  ],
  scale:
    "Tens of thousands of runs in flight concurrently; a run spans anywhere from a handful of steps to hundreds and lasts from seconds to many hours; individual tool calls range from milliseconds to minutes; the fleet is redeployed regularly and workers die routinely, so at any instant thousands of in-flight runs are mid-step when a process disappears",
  referenceArchitecture:
    "Model each run as a durable, checkpointed workflow rather than an in-memory loop, because no process can be trusted to stay alive for an hour. The authoritative state of a run lives in durable storage — an append-only log of steps (model call issued, tool requested, tool result, decision) plus the current position — and a worker executes the loop by reading that state, doing the next step, and durably recording the outcome before advancing. If the worker dies, another picks the run up from the last committed checkpoint and continues; nothing is lost because nothing that mattered lived only in memory. The subtle core is that the loop is full of side effects (a tool that charged a card or sent an email must not fire twice on resume), so each step is made idempotent: derive a stable idempotency key per tool invocation (run id + step index + a hash of the arguments), record 'about to call' and 'call result' as distinct committed events, and on replay check whether that key already completed before re-executing — the workflow replays its decision history but external effects execute exactly once. This is the durable-execution / event-sourcing pattern (Temporal, AWS Step Functions, Cadence, or a homegrown state-machine-plus-log all express it); what matters is that a step's completion is committed atomically with the intent to advance. Tool execution itself is the untrusted boundary: run each tool in an isolated sandbox (a locked-down container, microVM, or WASM runtime) with a hard timeout, CPU/memory caps, and a constrained network egress policy, so a hostile or buggy tool can't exhaust the host or reach things it shouldn't; failures are classified (retryable transient vs. permanent) and retried with backoff under the same idempotency key. Safety and control wrap the loop: every run carries a step budget and a cost/token budget, and the loop checks them each iteration so a model stuck in a repeating tool-call cycle is halted rather than burning money forever; dangerous tools are gated behind a human-in-the-loop approval that durably suspends the run (it parks with zero compute cost and resumes on the approval event, possibly hours later); cancellation sets a durable flag the loop honors at the next checkpoint. A control plane accepts run submissions and enqueues them; a pool of stateless workers leases runs from the queue (with a visibility timeout / lease so a crashed worker's run is redelivered), executes steps, and heartbeats; because most of a run's wall-clock time is spent waiting on model calls and slow tools, a worker should not be pinned to one run — thousands of suspended runs cost only storage, and workers are scheduled onto runnable steps, so concurrency is bounded by step throughput, not by run count. Every step emits a span into a trace keyed by run id, giving an inspectable timeline of prompts, tool calls, arguments, results, and budget consumption for debugging and audit. Equally valid variants: leaning on an off-the-shelf durable-execution engine vs. building the state machine over a transactional queue/DB; choosing container vs. microVM vs. WASM isolation per the trust and cold-start tradeoff; or a fully event-driven design where each step transition is a message. What must be present is durable resumable state, exactly-once external effects, sandboxed tools, and enforced run budgets.",
  rubric: [
    {
      key: "durable-resumable-state",
      title: "Durable execution & resumability",
      weight: 35,
      criteria:
        "Treats a run as long-lived state that cannot live in a single process's memory for its duration, and persists progress such that a worker crash, deploy, or restart mid-run resumes from the last committed point instead of restarting or losing the run. A strong answer identifies the atomicity requirement — a step's result and the advance past it must commit together, or a crash in the gap corrupts the run — and reasons about replaying the decision history to reconstruct state. An adequate answer says 'save state to a database' but is vague about what a checkpoint contains, when it commits, and how resume actually picks up. The mechanism (durable-execution engine, event-sourced log, state machine over a transactional store) is free; the property — no in-flight run is lost when its process dies — is not.",
    },
    {
      key: "idempotent-tools-sandbox",
      title: "Idempotent side effects & sandboxed tools",
      weight: 25,
      criteria:
        "Recognizes that resuming a run replays steps that had real external side effects, so tool calls must execute exactly once despite retries and replays — via a stable per-call idempotency key, recording intent and result as distinct events, and checking completion before re-executing. Separately, treats tools as an untrusted execution boundary: isolation (e.g. container/microVM/WASM), hard timeouts, resource caps, and constrained egress, with transient-vs-permanent failure classification driving retry-with-backoff. A great answer ties the two together — a retried or replayed tool call must not double-charge/double-send — rather than treating idempotency and sandboxing as unrelated checkboxes.",
    },
    {
      key: "control-safety-budgets",
      title: "Loop control, budgets & human-in-the-loop",
      weight: 20,
      criteria:
        "The agent loop is bounded: per-run step caps and cost/token budgets checked each iteration so a runaway or repeating agent is halted rather than looping or spending without limit, plus responsive cancellation. Dangerous actions can require human approval, and a strong answer has that approval durably suspend the run at ~zero compute cost and resume it (possibly hours later) on the approval event — not a thread blocked waiting. Distinguishes bounding the product's own autonomous agents (a legitimate safety control) from arbitrary limits, and reasons about where in the loop each check belongs so a budget can't be blown between checks.",
    },
    {
      key: "concurrency-observability",
      title: "Concurrency at scale & tracing",
      weight: 20,
      criteria:
        "Schedules many thousands of concurrent runs without pinning a worker (and its memory) to each one for its full multi-hour lifetime — recognizing that most run time is spent idle awaiting model/tool calls, so suspended runs should cost only storage and stateless workers should lease runnable steps from a queue with a lease/visibility timeout that redelivers a dead worker's run. A strong answer makes multi-step runs observable end to end: a per-run trace of prompts, tool calls, arguments, results, decisions, and budget spend, so a stuck or misbehaving run can be diagnosed after the fact. An adequate answer scales workers but has no story for inspecting what a run actually did.",
    },
  ],
  seniorAdditions: [
    "A precise account of the commit boundary: how a step's result and the position advance land atomically (single transaction, or an outbox pattern) so a crash in the window can't either lose the work or replay its side effect",
    "Handling non-deterministic replay — external calls, timestamps, and randomness must be recorded and replayed from the log rather than re-executed, or resume diverges from the original run",
    "Backpressure and fairness across tenants so one caller's ten-thousand-step run or a slow tool can't starve everyone else's runs of worker capacity or model quota",
    "Poison-run handling: a run that crashes a worker every time it's leased should be detected (redelivery count) and quarantined rather than crash-looping the fleet",
    "Cost and safety observability as first-class: per-run/per-tenant spend dashboards, budget-exhaustion alerts, and an audit trail of which human approved which dangerous action and when",
  ],
  followUps: [
    "A worker dies right after your tool executed a payment but before the result was recorded. When another worker picks the run up, how does it know the payment already happened and not charge again?",
    "Walk me through exactly what gets written, and in what order, when a single step completes — where's the window where a crash corrupts the run, and how do you close it?",
    "An agent gets stuck calling the same tool with the same arguments in a loop. What stops it, and at what point in the loop does that check run?",
    "A run needs human approval to send an email and the human takes six hours to click approve. What is that run doing for those six hours, and what is it costing you?",
    "You have 10,000 concurrent runs but most are just waiting on slow model or tool calls. How many workers do you actually need, and why isn't it 10,000?",
  ],
};
