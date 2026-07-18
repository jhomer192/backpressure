import type { Problem } from "./types";

export const mlTrainingPlatform: Problem = {
  id: "ml-training-platform",
  title: "Design a distributed model-training platform",
  blurb:
    "Pack a finite, expensive GPU cluster with training jobs that each need all their GPUs at once, survive the hardware failures a big run will inevitably hit, and share the cluster fairly across competing teams.",
  prompt:
    "Design the platform that lets many ML teams at a company share one GPU cluster to run training jobs. A job ranges from a single-GPU fine-tune that finishes in an hour to a foundation-model run that holds hundreds of GPUs for weeks. A team submits a job describing what it needs — how many GPUs, how much memory, its container and data — and the platform decides when and where it runs. The cluster is finite and every idle GPU is money burned. Walk me through how a submitted job gets placed onto GPUs and runs to completion, and what happens when things go wrong along the way.",
  requirements: [
    "Accept job submissions that declare a resource shape (GPU count, memory, interconnect needs) and schedule them onto the cluster",
    "Run jobs from a single GPU up to many hundreds of GPUs that stay resident for hours to weeks",
    "Keep GPUs fed with input data so compute doesn't stall waiting on the data pipeline",
    "Share a scarce cluster across many teams with quotas and some notion of fairness under contention",
    "Tolerate hardware failures during long runs without discarding all the work done so far",
    "The hard part: a distributed job needs ALL its GPUs simultaneously or none of them are useful, those GPUs must be well-connected to each other, and over a multi-week run on hundreds of GPUs a hardware failure is not an if but a when",
  ],
  scale:
    "A cluster of thousands of GPUs across hundreds of hosts; jobs span 1 to ~500+ GPUs; the largest runs hold their allocation for days to weeks; per-GPU hardware failure rates mean a 500-GPU run expects to hit a failure every few hours to few days; GPUs cost tens of thousands of dollars each and the cluster is capacity-capped, so a few percent of idle time is a large dollar figure; dozens of teams compete for the same pool",
  referenceArchitecture:
    "A control plane accepts jobs into per-team queues, each job declaring its resource shape (GPU count, per-GPU memory, and interconnect/topology requirements). A scheduler matches queued jobs against a live inventory of cluster resources. The central move that separates this from ordinary job scheduling is gang scheduling: a distributed training job is all-or-nothing — 512 workers running collective operations (all-reduce of gradients every step) are useless if 500 are placed and 12 are waiting, and a naive scheduler that grants GPUs incrementally will deadlock two big jobs each holding half of what they need. So the scheduler must find and commit the entire allocation atomically, and it must be topology-aware: those 512 GPUs should be packed onto as few racks / NVLink islands / network spines as possible, because gradient all-reduce is bandwidth-bound and GPUs scattered across the cluster run the whole job at the speed of the worst link. This makes scheduling a bin-packing problem where fragmentation is the enemy — many small jobs can strand the cluster into a state where no contiguous block large enough for a big job exists, so the scheduler needs defragmentation, backfill (slotting small short jobs into gaps while a big job's allocation accumulates), and reservations. Fault tolerance is the second pillar: over a run of hundreds of GPUs for days, a GPU will fall off the bus, a host will crash, a network link will flap. The standard defense is checkpointing — periodically snapshot model weights + optimizer state to durable storage — so a failure restarts from the last checkpoint rather than step zero. The cadence is a real tradeoff: checkpointing too often wastes GPU time writing terabytes of optimizer state and stalls all workers (they must sync); too rarely and a failure near the end throws away hours of work. A reasonable target is to lose no more than some bounded fraction of progress, which ties cadence to the observed failure rate (roughly, checkpoint interval near the square root of the product of checkpoint cost and mean-time-between-failures). Detection matters too: a single hung worker silently stalls the entire gang, so the platform needs health/heartbeat monitoring that kills-and-restarts the whole gang fast rather than paying for hundreds of idle GPUs waiting on one dead peer. The third pillar is the data pipeline: at hundreds of GPUs the input pipeline must deliver shuffled, decoded, augmented batches fast enough that expensive accelerators never wait on storage — sharded reads from object/parallel storage, prefetch and overlap of loading with compute, and local caching of hot data, because a GPU stalled on I/O is as wasted as an idle one. The fourth is sharing economics: teams get quotas, but a static partition of a scarce cluster guarantees idle GPUs (team A idle while team B queues), so the platform overcommits — lets teams burst above quota into idle capacity — backed by preemption: when a higher-priority or under-quota job needs GPUs held by a preemptible burst job, the scheduler checkpoints and evicts the low-priority job to reclaim them, which is only cheap because checkpointing exists. Capacity/utilization: if the cluster is thousands of GPUs at tens of thousands of dollars each, single-digit-percent idle time is millions of dollars a year, so the north-star metric is cluster-wide GPU utilization (allocated AND actually computing), and the scheduler is judged on how little it strands. Equally valid variants: elastic training that grows/shrinks worker count on the fly instead of gang-restarting; asynchronous or in-memory/peer checkpointing to cut checkpoint stalls; a dominant-resource-fairness allocator vs. strict priority tiers; hierarchical schedulers where teams get sub-schedulers under a global one. The specific stack (e.g. Kubernetes+Kueue, Slurm, Ray, an in-house scheduler) is interchangeable — what matters is atomic topology-aware gang placement, failure-aware checkpoint/restart, a non-starving data path, and preemption-backed fair sharing that keeps utilization high.",
  rubric: [
    {
      key: "gang-topology-scheduling",
      title: "Gang scheduling & topology-aware placement",
      weight: 35,
      criteria:
        "Recognizes that a distributed job is all-or-nothing: its GPUs must be granted atomically, because a partial allocation both wastes the placed GPUs and risks deadlock when two big jobs each hold half of what they need. Treats placement as topology-aware bin-packing — the allocated GPUs must be well-connected (same rack / interconnect island) because synchronous gradient exchange runs at the speed of the worst link — and confronts fragmentation, where many small jobs strand the cluster so no big job fits, with backfill, defragmentation, or reservations. A great answer reasons about why incremental granting deadlocks and how it packs for interconnect locality; an adequate one just says 'reserve the GPUs the job asked for' without the atomicity or topology insight.",
    },
    {
      key: "fault-tolerance-checkpointing",
      title: "Fault tolerance & checkpointing at scale",
      weight: 30,
      criteria:
        "Starts from the premise that at hundreds of GPUs over days a hardware failure is expected, not exceptional, and that a single dead or hung worker stalls the entire synchronous gang — so the design detects failures fast (heartbeats/health checks) and restarts from saved state rather than from scratch. Checkpoint cadence is treated as an explicit tradeoff between wasted work on failure and the cost of stalling all workers to snapshot large optimizer state, ideally tied to the observed failure rate. A strong answer quantifies the tradeoff (how much progress is acceptable to lose, roughly how often to checkpoint given the failure rate) and addresses fast detection of a silently-hung worker; a weak one says 'save checkpoints' with no cadence reasoning or no detection story.",
    },
    {
      key: "data-pipeline",
      title: "Input data pipeline keeping GPUs fed",
      weight: 15,
      criteria:
        "Recognizes that an expensive GPU stalled waiting on input data is as wasted as an idle one, and that at scale the pipeline must deliver decoded, shuffled, augmented batches fast enough to overlap with compute rather than block it — via prefetch, sharded/parallel reads, and caching of hot data. A strong answer identifies storage bandwidth or preprocessing CPU as a real bottleneck that can bound throughput independent of GPU count, and overlaps loading with the training step; a weak one ignores data movement entirely and assumes the GPUs are the only resource that matters.",
    },
    {
      key: "fair-sharing-utilization",
      title: "Fair sharing, quotas, preemption & utilization economics",
      weight: 20,
      criteria:
        "Shares a scarce cluster across teams without either starving anyone or leaving GPUs idle: quotas exist, but the design lets teams burst into unused capacity and reclaims it via preemption — checkpointing and evicting low-priority jobs — rather than statically partitioning the cluster and guaranteeing waste. Treats cluster-wide utilization (GPUs actually computing) as the primary economic metric, since idle expensive hardware is the dominant cost. A strong answer connects preemption to checkpointing (eviction is only cheap because state is saved), reasons about big-job starvation under a stream of small jobs, and thinks in dollars of idle GPU time; a weak one proposes a fixed per-team partition or a naive FIFO queue.",
    },
  ],
  seniorAdditions: [
    "Elastic training that grows or shrinks a job's worker count on the fly (rendezvous/reconfiguration) instead of gang-restarting from a checkpoint on every failure or preemption",
    "Reducing checkpoint stall: asynchronous checkpointing, sharded/distributed checkpoint writes, or in-memory/peer replication of state so a snapshot doesn't halt all workers on the write path",
    "A principled fairness allocator (e.g. dominant resource fairness) with priority tiers and preemption policy, plus reservations/aging so large jobs aren't starved indefinitely by a stream of small ones",
    "Straggler and silent-failure detection — distinguishing a genuinely slow worker from a hung one, and NCCL/collective-level health so one bad link doesn't quietly drag the whole run's step time",
    "Detailed utilization accounting: allocated-vs-computing GPU-hours by team, fragmentation metrics, showback/chargeback per team, and using idle-capacity signals to admit preemptible best-effort work",
  ],
  followUps: [
    "Two 300-GPU jobs are queued on a 512-GPU cluster and small jobs keep arriving — how do you place a big job without deadlocking, and without it waiting forever?",
    "A 512-GPU run loses one GPU 20 hours in. Walk me through exactly what happens from detection to the job making forward progress again.",
    "How do you choose the checkpoint interval, and what changes if optimizer state is 4 TB versus 400 GB?",
    "The cluster shows 95% of GPUs allocated but average GPU compute utilization is 60%. Where did the other 35% go, and how do you find it?",
    "Team A is under quota and needs 128 GPUs that are currently held by Team B's best-effort burst job. What does the platform do, and what does Team B lose?",
  ],
};
