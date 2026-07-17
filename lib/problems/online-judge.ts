import type { Problem } from "./types";

export const onlineJudge: Problem = {
  id: "online-judge",
  title: "Design an online judge (like LeetCode)",
  blurb:
    "Run untrusted code from strangers, at contest-spike volume, without letting any of it escape, cheat, or take down a host.",
  prompt:
    "Design a system like LeetCode's judge. A user writes a solution in some language, hits submit, and the system compiles and runs it against a set of hidden test cases, then returns a verdict — Accepted, Wrong Answer, Time Limit Exceeded, Runtime Error — usually within a couple of seconds. The code is arbitrary and untrusted. During a contest, tens of thousands of people submit at once. Walk me through what happens between the submit button and the verdict.",
  requirements: [
    "Compile and execute user-submitted code in multiple languages against a battery of hidden test cases",
    "Return a correct verdict (Accepted / Wrong Answer / TLE / MLE / Runtime Error / Compile Error) with the failing case's feedback",
    "Enforce strict CPU-time, wall-clock, memory, and output limits per submission",
    "Handle bursty load — a contest starts and submissions jump from a trickle to thousands per minute",
    "The hard part: the code is fully untrusted and actively adversarial, so it must not read other users' data, reach the network, exhaust the host, or break out of its box",
  ],
  scale:
    "Thousands of submissions per minute at contest peak (idle most of the time), each running against dozens of test cases under ~1–2s time limits; a global user base submitting in many languages",
  referenceArchitecture:
    "A submission API validates and persists the submission, then enqueues a job on a durable queue rather than running code inline — this decouples the bursty arrival rate from the finite pool of execution workers and lets the queue absorb contest spikes. A pool of judge workers pulls jobs and runs the untrusted code inside a strong isolation boundary: a locked-down container or microVM (e.g. gVisor/Firecracker/a purpose-built sandbox like isolate) with no network, a read-only/ephemeral filesystem, a non-privileged user, a restricted syscall surface (seccomp), and hard resource caps enforced by the kernel (cgroups for CPU/memory, rlimits, and a wall-clock kill on top of CPU-time limits because a process can sleep or spin). Compilation happens in the same jail. The runner streams each hidden test case's input, captures stdout, compares against expected output (exact, or a custom checker for problems with multiple valid answers), and short-circuits to a verdict on the first failing or limit-exceeding case. Results are written back and pushed to the user. Capacity: a few thousand submissions/min × dozens of cases each is a lot of short-lived executions, so worker count is sized to peak concurrency and the sandbox must spin up in milliseconds — pre-warmed sandboxes or a microVM pool matter. Fairness under contest load needs per-user concurrency caps so one person's spam can't starve the queue, and ideally the queue is FIFO-ish so early submitters aren't penalized. Equally valid: microVMs vs container+gVisor vs a WASM runtime for languages that compile to it; running all test cases in one sandbox invocation vs one-per-case; a separate high-priority lane for contests. The isolation mechanism is interchangeable — what's non-negotiable is that a successful breakout or a fork-bomb can't affect the host or other tenants.",
  rubric: [
    {
      key: "isolation-security",
      title: "Isolation & untrusted-code containment",
      weight: 35,
      criteria:
        "Treats the submitted code as actively hostile, not merely buggy: it runs inside a real isolation boundary that denies network access, filesystem access to anything sensitive, and privilege escalation, so a breakout can't read other users' submissions/tests or touch the host. The answer names the threat (data exfiltration, host takeover, resource exhaustion as a DoS) and defends it by construction. A great answer reasons about defense in depth and the blast radius of a full container/VM escape; an adequate one says 'run it in a container' without asking what the container still exposes.",
    },
    {
      key: "resource-limits",
      title: "Resource limits & deterministic verdicts",
      weight: 20,
      criteria:
        "Every submission runs under enforced CPU-time, wall-clock, memory, and output-size caps, with the distinction that CPU-time alone doesn't stop a sleeping or blocked process (so wall-clock kill and fork/PID caps are also needed). The verdict is reproducible and fair — limits don't drift with host load, and TLE/MLE are detected reliably rather than by luck. Distinguished by handling adversarial cases (infinite loop, fork bomb, giant output, memory balloon) explicitly.",
    },
    {
      key: "queue-fairness",
      title: "Submission queue & fairness under spikes",
      weight: 25,
      criteria:
        "Execution is decoupled from submission via a durable queue so a contest spike lengthens wait time instead of dropping submissions or crashing the API, and workers scale against queue depth. Fairness is addressed: per-user concurrency limits so one spammer can't monopolize the pool, and ordering that doesn't punish early submitters. A strong answer reasons about the idle-vs-peak ratio (why a fixed always-on fleet is wasteful) and what latency users will actually experience mid-contest.",
    },
    {
      key: "grading-pipeline",
      title: "Grading correctness & feedback",
      weight: 20,
      criteria:
        "Solutions are checked against hidden test cases with the right comparison semantics — exact match with sane output normalization (trailing whitespace, line endings) where appropriate, and a custom checker/validator where multiple outputs are correct (floating-point tolerance, any-valid-answer problems) — and the pipeline returns an actionable verdict naming which case failed. Test data stays confidential even from a sandbox escape. Distinguished by short-circuiting on first failure, handling compile errors distinctly from runtime failures, and treating multi-language toolchains as first-class rather than assuming one runtime.",
    },
  ],
  seniorAdditions: [
    "Pre-warmed sandbox/microVM pools so per-submission startup is milliseconds, not seconds, keeping p99 low during a contest surge",
    "A dedicated high-priority contest lane isolated from the normal-practice queue, with autoscaled capacity provisioned ahead of a scheduled contest start",
    "Anti-cheat and abuse handling: detecting hardcoded outputs, plagiarism/similarity across submissions, and attempts to fingerprint or probe the sandbox",
    "Result caching / idempotency so an identical resubmission or a worker retry doesn't double-execute, and exactly-once verdict writes despite at-least-once queue delivery",
    "Deterministic resource accounting (pinned CPUs, disabled turbo/frequency scaling) so time limits mean the same thing on every host, plus observability into per-language runtime overhead",
  ],
  followUps: [
    "A submission is `while(true) fork();` — walk me through every layer that stops it from taking down the host.",
    "Two users submit within a millisecond of each other during a contest. What guarantees the earlier one isn't judged slower?",
    "Your time limit is 1 second, but the same code passes on one worker and TLEs on another. What's wrong and how do you fix it?",
    "How do you keep the hidden test cases secret from code that might try to read them off disk?",
    "A problem has many correct answers (e.g. 'output any valid path'). How does your judge decide Accepted?",
  ],
};
