import type { Problem } from "./types";

export const twitchChat: Problem = {
  id: "twitch-chat",
  title: "Design Twitch chat (massive live fanout)",
  blurb:
    "One chat room, millions of viewers: fanning every message to everyone at once, with moderation and rate limits.",
  prompt:
    "Design the live chat for a streaming platform like Twitch. When someone is watching a stream, they see a shared chat room for that channel and can post messages that everyone else watching sees in real time. A single popular channel can have millions of concurrent viewers all watching one stream and one chat — so a message from any of them may need to reach millions of people within a second or two. Moderators and automated filters remove messages and time out or ban users, and there are rate limits and slow-mode so the chat doesn't become unreadable. Walk me through how you'd build it, with the millions-in-one-room case as the hard part.",
  requirements: [
    "Post messages to a channel's chat; deliver to all connected viewers of that channel in near-real-time",
    "Handle a single channel with millions of concurrent viewers (extreme fanout to one room)",
    "Moderation: mods and automated filters delete messages, time out / ban users, enforced fast",
    "Rate limits, slow-mode, and per-user throttling so the room stays readable",
    "Constraint: the bottleneck is fanout to millions of sockets in one room, not total message storage",
  ],
  scale:
    "~10M+ concurrent viewers on a top channel, millions of concurrent connections per big stream, thousands of channels live at once, message send rate capped per user but aggregate reads in the tens of millions/sec on a hot channel",
  referenceArchitecture:
    "Viewers hold a persistent connection (WebSocket) to a large, stateless edge/gateway tier; each gateway node handles many thousands of sockets. The scaling invariant: a channel's chat is a single logical topic on a pub/sub bus, and a gateway subscribes ONCE per channel it has viewers for — not once per viewer. So when a message is published to channel X, it's delivered to each gateway holding X's viewers a single time, and each gateway locally fans it out to its own sockets for X. That turns a 10M-viewer room from 10M cross-network sends into ~(number of gateways) sends, with the final fanout being cheap in-process socket writes. Message flow: a send hits an ingest tier that applies per-user rate limits, slow-mode, and ban/timeout checks synchronously (rejecting most abuse before it fans out), runs automated moderation filters, and only then publishes accepted messages to the channel topic for fanout. Chat is largely ephemeral — the value is the live stream of messages; a bounded recent-history buffer (e.g. last N messages, in memory) lets late joiners see context, and full durable archival is a separate, optional, off-path concern. Moderation state (timeouts, bans, banned words) lives in a fast shared store keyed by channel and checked at ingest; a delete/ban is itself a control message fanned out on the same topic so clients hide the message and stop accepting from that user near-instantly. Backpressure matters: at millions of viewers you can't deliver every message to everyone if senders exceed what humans can read — slow-mode and aggregate rate caps bound the publish rate, and for the very largest rooms the system may sample/drop or coalesce so no single socket is asked to render an impossible stream. Capacity: the design is sized by concurrent connections (tens of millions of sockets across the gateway fleet) and per-channel publish rate (bounded by rate limits), NOT by durable write throughput. Equally valid: hierarchical fanout (a tree of relay nodes) for the biggest rooms, and sharding one giant room's viewers across multiple relay groups that each receive the topic once.",
  rubric: [
    {
      key: "fanout",
      title: "Massive single-room fanout",
      weight: 40,
      criteria:
        "Delivering one message to millions of viewers in a single room scales with the number of gateway/relay nodes, not the number of viewers — the message crosses the network once per node (or via a relay tree), and the final per-socket fanout is cheap and local. The candidate explicitly avoids per-viewer fanout, sizes the system by concurrent connections rather than storage, and can reason about the largest-room case as the design driver.",
    },
    {
      key: "connection-tier",
      title: "Connection tier & real-time transport",
      weight: 20,
      criteria:
        "A stateless, horizontally scalable tier holds millions of persistent connections, with a clear model for how a message published to a channel reaches the right gateways (subscribe-per-channel, not per-user) and then the right sockets. The candidate reasons about connection count as the primary capacity dimension and handles join/leave churn and late-joiner context without replaying everything.",
    },
    {
      key: "moderation",
      title: "Moderation & abuse control",
      weight: 20,
      criteria:
        "Moderation (deletes, timeouts, bans, automated filters) is enforced at ingest before fanout where possible, backed by fast shared per-channel state, and enforcement actions propagate to clients near-instantly (e.g. as control messages on the same channel). The candidate handles a banned user's in-flight messages and keeps the moderation check off the durable-write critical path.",
    },
    {
      key: "rate-backpressure",
      title: "Rate limits & backpressure",
      weight: 20,
      criteria:
        "Per-user rate limits and slow-mode bound the publish rate so the room stays readable and the fanout load is controlled, and the candidate confronts backpressure at extreme scale — when message volume exceeds what a viewer can consume, the system degrades gracefully (sampling/coalescing/dropping) rather than collapsing or unboundedly buffering. Chat is treated as mostly ephemeral, with durability an off-path secondary concern.",
    },
  ],
  seniorAdditions: [
    "Hierarchical / tree fanout for the very largest rooms so no single relay node is a fanout bottleneck",
    "Graceful degradation under overload: message sampling or coalescing on huge rooms so sockets never fall unboundedly behind",
    "Sharding a single mega-room's viewers across relay groups that each receive the channel topic once",
    "Per-connection outbound buffering with drop-oldest policy so a slow client can't back up the gateway",
    "Regional gateway locality so the last-mile socket writes happen close to viewers, minimizing tail latency",
  ],
  followUps: [
    "A channel hits 10M concurrent viewers and someone posts a message — trace exactly how it reaches all 10M without 10M network sends.",
    "Chat volume exceeds what any human can read — what do you actually deliver to each viewer, and what do you drop?",
    "A mod bans a user who has three messages in flight — how do those get suppressed everywhere fast?",
    "A gateway node holding 500k sockets crashes — what happens to those viewers and how do they recover?",
    "How does a viewer who joins mid-stream see recent chat context without you replaying the whole history?",
  ],
};
