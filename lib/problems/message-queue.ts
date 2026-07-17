import type { Problem } from "./types";

export const messageQueue: Problem = {
  id: "message-queue",
  title: "Design a distributed message queue (like Kafka)",
  blurb:
    "A durable append-only log at millions of messages/sec, where ordering and 'did this get delivered exactly once' are the whole game.",
  prompt:
    "Design a distributed message queue that producers write to and consumers read from, decoupling services that publish events from those that process them. It must be durable — an acknowledged message survives crashes — and it must scale horizontally to very high throughput. Design how messages are stored and partitioned, how consumers track what they've processed, and what delivery and ordering guarantees you offer.",
  requirements: [
    "Producers publish messages; consumers read them, decoupled in time from producers",
    "An acknowledged message is durable — it survives broker crashes",
    "Scale throughput horizontally across many brokers",
    "Let multiple consumers share the work of a topic and track their progress",
    "The hard part: define and actually honor ordering and delivery guarantees (at-least-once vs. exactly-once) under failures and retries",
  ],
  scale:
    "Millions of messages/sec aggregate across the cluster; topics with far more throughput than one broker can handle; messages retained for hours to days; consumers that can lag, crash, and restart; brokers that fail.",
  referenceArchitecture:
    "The core is a partitioned, append-only commit log. A topic is split into partitions, each an ordered sequence of messages identified by a monotonically increasing offset; partitions are spread across brokers so aggregate throughput scales with partition count — this is the horizontal-scaling lever. Each partition is persisted as an append-only log on disk (sequential writes are fast, and the OS page cache makes tailing reads cheap), so the queue is durable by being a log, not by holding messages in memory. Durability against broker loss comes from replication: each partition has a leader and followers on other brokers; a write is acknowledged once it's replicated to a quorum / in-sync set, so an acknowledged message survives leader failure via follower promotion. Ordering is deliberately scoped: total order is guaranteed only within a partition, not across a topic — producers choose a partition (often by key) to co-locate messages that must be ordered together, trading global ordering for scale. Consumers are organized into consumer groups: each partition is assigned to exactly one consumer in a group so the group parallelizes across partitions, and each consumer tracks a committed offset marking how far it has processed. Delivery semantics fall out of when the offset is committed relative to processing: commit-after-processing yields at-least-once (a crash between processing and commit reprocesses — duplicates possible); commit-before yields at-most-once (loss possible). 'Exactly-once' is really at-least-once plus idempotency — dedup via producer sequence numbers on the write side and idempotent/transactional application of effects on the consume side — genuine exactly-once end-to-end requires the consumer's side effects to participate. Capacity: millions/sec is met by fanning across enough partitions/brokers that each handles a tributary of the load; retention is bounded by disk (time- or size-based), and consumers reading old data just seek to an older offset. Equally valid: a segmented log with compaction, pull-based consumers (consumer-driven offsets, as here) vs. push with broker-side ack tracking (more like classic queues), and quorum vs. primary-backup replication.",
  rubric: [
    {
      key: "delivery-semantics",
      title: "Delivery & ordering guarantees under failure",
      weight: 35,
      criteria:
        "States precise guarantees rather than 'it delivers messages': ties at-least-once / at-most-once to when progress is committed relative to processing, and treats 'exactly-once' honestly as at-least-once plus idempotency/dedup rather than magic. Reasons about what a producer retry or a consumer crash-and-restart actually does to duplicates and loss, and scopes ordering to where it's actually guaranteed.",
    },
    {
      key: "log-durability",
      title: "Durable log & replication",
      weight: 25,
      criteria:
        "Persists messages durably and ordered (an append-only commit log is the natural fit given per-partition offsets) and makes an acknowledged write survive broker loss by replicating to more than one node before acking — with an explicit stance on the ack/quorum point and the durability-vs-latency trade it implies. Distinguishes 'written and acked' from 'might be lost', and handles the loss of the node coordinating a partition without losing acknowledged data.",
    },
    {
      key: "consumers-offsets",
      title: "Consumer groups & offset tracking",
      weight: 20,
      criteria:
        "Lets multiple consumers share a topic's work by assigning partitions across a group so each message is processed by one consumer in the group, and tracks per-consumer progress with a committed offset so a restart resumes correctly. Reasons about rebalancing when a consumer joins/leaves and about consumer lag as a first-class signal.",
    },
    {
      key: "partitioning-throughput",
      title: "Partitioning & horizontal throughput",
      weight: 20,
      criteria:
        "Uses partitioning as the scaling mechanism — throughput grows with partitions spread across brokers — and understands the tension it creates: more partitions buy parallelism but you only get ordering within a partition, so keys that must stay ordered must share one. Does capacity math tying partition/broker count to the target rate rather than assuming one cluster magically absorbs millions/sec.",
    },
  ],
  seniorAdditions: [
    "Adds producer idempotency (sequence numbers) and/or transactional writes so retries don't duplicate, and pairs it with idempotent consumers for real end-to-end exactly-once",
    "Reasons about the in-sync replica set and the acks/quorum knob as an explicit durability-vs-latency dial, including what happens when replicas fall behind",
    "Handles poison messages and consumer-side failures with retry/dead-letter handling instead of blocking the partition forever",
    "Discusses backpressure and consumer lag: what happens when consumers can't keep up, and how retention bounds the blast radius",
    "Addresses hot partitions from a skewed key and how to repartition or choose keys to spread load without breaking required ordering",
  ],
  followUps: [
    "A consumer processes a message, then crashes before recording that it did. What does the next consumer do, and is that a duplicate or a loss?",
    "Two messages with the same key must be processed in order. How does your design guarantee that, and what does it cost you in scalability?",
    "A producer sends, times out, and retries — but the first send actually succeeded. How do you avoid a duplicate?",
    "You promise 'exactly-once'. Pin down exactly what that means in your system and where the idempotency actually lives.",
    "A broker holding a partition leader dies. What happens to in-flight writes, and how do you not lose acknowledged messages?",
  ],
};
