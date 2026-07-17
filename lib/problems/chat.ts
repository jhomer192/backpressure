import type { Problem } from "./types";

export const chat: Problem = {
  id: "chat",
  title: "Design a chat / messaging service",
  blurb: "Stateful connections, offline delivery, and what 'delivered' actually means.",
  prompt:
    "Design a real-time messaging service like WhatsApp: users send 1:1 messages that arrive on the recipient's device within a second, including when the recipient is currently offline. Show sent / delivered / read receipts.",
  requirements: [
    "Messages arrive in near real time when the recipient is online",
    "Messages sent to an offline recipient are delivered when they come back",
    "Messages appear in the right order within a conversation",
    "Sent / delivered / read status per message",
  ],
  scale: "~500M daily active users, ~50B messages/day, users online on multiple devices",
  referenceArchitecture:
    "Clients hold a persistent connection (WebSocket, or long-poll as the fallback) to a stateful gateway/connection service — plain request/response HTTP cannot push. Because connections are stateful, a session registry (which user is connected to which gateway node, e.g. in Redis) is needed so a message for user B can be routed to the exact node holding B's connection; the load balancer must therefore support sticky/long-lived connections, and gateway nodes are not interchangeable mid-connection. Send path: A's message goes to a message service, is persisted first (durability before delivery — the store is the source of truth, not the socket), then the session registry is consulted: if B is online, push down B's connection; if not, the message simply stays in the store and is fetched on reconnect, optionally with a push notification. Storage is write-heavy at ~50B/day, so a wide-column store (e.g. Cassandra) partitioned by conversation id with a clustering key on message sequence/timestamp is a natural fit — reads are almost always 'recent messages in this conversation'. Ordering should come from a per-conversation sequence number rather than client wall-clock timestamps, which skew across devices. Receipts are just additional small events flowing back on the same path. Multi-device means a fan-out per user's active devices and per-device delivery state. Capacity: ~50B messages/day ≈ 600k writes/sec to the message store, shardable by conversation id so no single node is hot; the connection tier is sized by concurrent sockets (hundreds of millions), not raw message rate, and is scaled independently. Equally valid alternatives: SSE or long-poll instead of WebSocket where a firewall-friendlier or simpler transport is wanted; a per-recipient inbox/queue model (write a copy per device) instead of a single shared per-conversation log that reconnecting clients page by sequence; and any wide-column or log-structured store — the property that matters is write-optimized, conversation-partitioned, sequence-ordered storage a reconnecting client can page by sequence, not a specific product.",
  rubric: [
    {
      key: "realtime-transport",
      title: "Real-time transport & connection state",
      weight: 30,
      criteria:
        "Recognizes the server must push, so a persistent connection is required — WebSocket, SSE, or long-poll — not request/response polling the client drives. Crucially, handles the consequence: connections are stateful, so there must be a registry mapping user/device → gateway node to route a message to the exact box holding that socket, and the load balancer must support sticky, long-lived connections (gateway nodes are not interchangeable mid-connection). Weak answers draw a WebSocket and stop, hand-waving how a message actually finds the node the recipient is connected to.",
    },
    {
      key: "offline-delivery",
      title: "Offline & delivery guarantees",
      weight: 25,
      criteria:
        "Persists the message before attempting delivery, so an offline (or mid-crash) recipient never loses it — the store is the source of truth, not the socket. Describes the reconnect/sync path and push notifications. Reasons about retries and at-least-once delivery implying idempotency / dedup by message id on the client.",
    },
    {
      key: "storage-ordering",
      title: "Storage & ordering",
      weight: 25,
      criteria:
        "A write-optimized store partitioned by conversation id, with capacity reasoning against ~50B messages/day. Ordering handled deliberately via a per-conversation sequence rather than trusting client clocks, and understands why two devices' timestamps can't order a conversation.",
    },
    {
      key: "receipts-multidevice",
      title: "Receipts & multi-device",
      weight: 20,
      criteria:
        "Models sent / delivered / read as distinct events with a concrete path back to the sender, and confronts multi-device: per-device delivery state and fan-out to a user's active connections. Doesn't treat one user as one socket.",
    },
  ],
  seniorAdditions: [
    "Persist-then-deliver ordering, so a gateway crash after ack never silently drops a message",
    "Client-generated message ids for idempotent retries and dedup under at-least-once delivery",
    "Per-conversation sequence numbers instead of client timestamps, so device clock skew can't reorder a chat",
    "Graceful connection draining on deploy — 500M sockets can't all reconnect at once (thundering herd, backoff with jitter)",
    "Group chat as a distinct fan-out problem, and the E2E-encryption implication that the server can't read or search bodies",
  ],
  followUps: [
    "The recipient's phone is off. Trace the message from send to eventual delivery.",
    "Your gateway node dies with 100k live connections on it. What do those clients experience?",
    "Two devices send messages a millisecond apart with skewed clocks. Who's first, and who decides?",
    "How does this change if messages are end-to-end encrypted?",
    "Scale this to 100-person group chats — what breaks first?",
  ],
};
