import type { Problem } from "./types";

export const pubSubSystem: Problem = {
  id: "pub-sub-system",
  title: "Design a publish/subscribe messaging system",
  blurb:
    "Topic fanout to many subscribers, where the whole difficulty is a slow consumer that can't be allowed to hold the fast ones — or the publisher — hostage.",
  prompt:
    "Design a topic-based publish/subscribe system: publishers send messages to named topics, and every subscriber to a topic receives the messages published to it. Subscribers come and go, some are fast and some are slow, and one topic may fan out to thousands of them. Design how topics and subscriptions are managed, what delivery semantics you offer to each subscriber, and — the crux — how you keep a slow or stuck subscriber from degrading delivery to everyone else or backing up the publisher.",
  requirements: [
    "Publishers send to a topic without knowing who the subscribers are; every subscriber to that topic receives its messages",
    "Subscribers can create and tear down subscriptions dynamically",
    "State a per-subscriber delivery guarantee (at-least-once / at-most-once) and honor it across crashes",
    "Fan a single topic out to a large number of subscribers efficiently",
    "The hard part: a slow or unresponsive subscriber must not block delivery to other subscribers or apply unbounded backpressure to the publisher",
  ],
  scale:
    "Hundreds of thousands of topics; a hot topic may fan out to 10k+ subscribers; ~1M messages/sec published aggregate; subscribers with wildly different consumption rates, some lagging by minutes, some disconnecting and reconnecting constantly.",
  referenceArchitecture:
    "Publishers write to a topic through a broker tier; the broker is responsible for fanout to that topic's subscribers. The key design decision is per-subscriber isolation of progress: each subscription gets its own logical delivery position, so a fast subscriber and a slow subscriber reading the same topic never share a cursor and never block each other. Two common realizations: (a) a durable per-topic log where each subscription holds its own offset and pulls at its own rate (fanout is cheap because the message is stored once and read many times; a lagging subscriber just has a larger offset gap, bounded by retention), or (b) per-subscriber queues where the broker copies each message into every subscriber's queue (isolation is explicit, but storage and write amplification grow with subscriber count). The shared-log model is usually preferred at high fanout precisely because it decouples one durable copy from N independent readers. Delivery semantics are per-subscription and fall out of when the subscriber's position advances relative to its acknowledgment: ack-after-process gives at-least-once (redelivery on crash, duplicates possible); ack-before gives at-most-once. Subscription management (create/delete, durable vs. ephemeral, subscriber liveness) lives in a control plane; ephemeral subscribers that vanish get their subscription reaped, durable ones retain their position across reconnects. Slow-consumer handling is the heart of the problem: because progress is per-subscriber, a slow subscriber only grows its own lag — but that lag can't be unbounded, so the design needs a policy: buffer up to a bound then apply backpressure to that subscriber only, drop oldest / conflate for that subscriber, or disconnect it — never let one subscriber's slowness turn into backpressure on the publisher or memory exhaustion on the broker. Retention/flow-control bounds the blast radius. Fanout at 10k subscribers is helped by hierarchical/tree fanout or edge broker tiers so no single node fans out to all of them. Capacity: 1M msg/sec is spread by partitioning topics across brokers; fanout cost is reads, not writes, in the log model, so it scales with read replicas / edge tiers. Equally valid: shared-log-with-offsets vs. per-subscriber-queue fanout, push vs. pull delivery, and broker-side vs. client-side subscription state — the design must be coherent about the slow-consumer consequence of whichever it picks.",
  rubric: [
    {
      key: "slow-consumer",
      title: "Slow-consumer isolation & backpressure",
      weight: 35,
      criteria:
        "Ensures each subscriber's consumption rate is independent — a slow or stuck subscriber grows only its own backlog and never blocks other subscribers or pushes backpressure onto the publisher. The candidate names a concrete bounded policy for what happens when a subscriber falls too far behind (backpressure to that subscriber only, drop/conflate, or disconnect) rather than assuming infinite buffering, and reasons about broker memory as a finite resource. This is the dimension that separates a real design from 'the broker sends to everyone'.",
    },
    {
      key: "fanout",
      title: "Efficient topic fanout at scale",
      weight: 25,
      criteria:
        "Fans one publish out to many subscribers without cost growing pathologically — typically by storing the message once and letting many independent readers consume it, rather than duplicating writes per subscriber where that would blow up. Candidate reasons about the storage/write-amplification vs. isolation trade of their fanout model and how a 10k-subscriber topic is served without a single node shouldering the whole fanout.",
    },
    {
      key: "delivery-semantics",
      title: "Per-subscriber delivery guarantees",
      weight: 20,
      criteria:
        "States a precise per-subscription guarantee and ties it to when a subscriber's position advances relative to acknowledgment — at-least-once (redelivery, duplicates) vs. at-most-once (possible loss) — rather than saying 'messages get delivered'. Reasons about what a subscriber crash-and-reconnect does to duplicates/loss and how a durable subscription resumes at the right place.",
    },
    {
      key: "subscription-mgmt",
      title: "Subscription lifecycle & scaling",
      weight: 20,
      criteria:
        "Handles subscribers coming and going: creating/tearing down subscriptions dynamically, distinguishing durable from ephemeral subscriptions, detecting dead subscribers and reaping them, and resuming a returning durable subscriber correctly. Ties topic/subscription volume to a partitioning/placement scheme so hundreds of thousands of topics and the aggregate publish rate are actually carried, with capacity reasoning rather than a single magic broker.",
    },
  ],
  seniorAdditions: [
    "Message filtering / attribute-based subscriptions so a subscriber gets only the subset it cares about without publishers knowing about it",
    "Conflation / last-value semantics for state-update topics so a reconnecting slow subscriber gets the latest state instead of replaying a huge backlog",
    "Wildcard/hierarchical topic matching and how the subscription index stays fast as topic count grows",
    "Explicit flow-control protocol (credit-based) between broker and subscriber so backpressure is cooperative rather than a silent drop",
    "Multi-tenant fairness and quotas so one publisher or one greedy subscriber can't starve others of broker resources",
  ],
  followUps: [
    "One subscriber to a hot topic processes messages 100x slower than the others. Trace what happens to it, to the other subscribers, and to the publisher.",
    "A subscriber disconnects for 10 minutes and reconnects. What does it receive, and what did that cost you to make possible?",
    "A topic has 10,000 subscribers and you publish one message. Walk through the work the system does — and where it would fall over if you did it naively.",
    "You promise at-least-once to a subscriber. Where exactly do duplicates come from, and what must the subscriber do about them?",
    "The broker is running out of memory because subscribers are lagging. What is your policy, and which subscribers feel it?",
  ],
};
