import type { Problem } from "./types";

export const slack: Problem = {
  id: "slack",
  title: "Design Slack (team messaging)",
  blurb:
    "Fanning a message to a 100k-member channel, and keeping every user's unread count honest.",
  prompt:
    "Design the backend for a team messaging product like Slack. Users belong to workspaces, and within a workspace they talk in channels — some public with tens of thousands of members, some private. Messages can start threads. When someone posts in a channel, everyone in that channel who's online should see it appear in near-real-time on every device they have open, and everyone who's offline should come back to an accurate unread count and be able to jump to their first unread message. Users can see who's online and who's typing, and can search the full history of their workspace by keyword. Walk me through how you'd build it.",
  requirements: [
    "Post messages to channels and start/reply in threads; deliver to all connected members' devices in near-real-time",
    "Maintain a correct per-user unread count and read cursor for every channel a user belongs to",
    "Show presence (online/away) and typing indicators",
    "Full-text search over a workspace's entire message history",
    "Constraint: a channel can have up to ~100k members, so one message can require distributing state to 100k users",
  ],
  scale:
    "~10M workspaces, ~5B messages/day (~60k msgs/sec avg, spikier at peak), channels up to ~100k members, users connected on 2–3 devices each",
  referenceArchitecture:
    "Clients hold a persistent connection (WebSocket) to a stateless gateway tier; a session registry tracks which gateway holds which user/device so events route to the right sockets. A message posted to a channel is written once to a durable, append-only per-channel log — a store keyed by channel_id and ordered by a monotonic per-channel sequence number — and that sequence is the backbone of ordering, threads (a thread is just messages carrying a parent id), and unread math. Fanout is the hard part: instead of writing a copy into 100k inboxes, keep one channel log and push a lightweight notification only to members currently connected — gateways subscribe interested sockets to a channel topic on a pub/sub bus, so a 100k-member channel with 5k people online costs ~5k socket writes, not 100k. Unread is derived, not stored per message: persist a per-user-per-channel last_read_seq, and unread = latest_seq − last_read_seq (approximate/capped for huge channels), so marking read is a single write rather than a row per (user, message). Presence and typing are ephemeral and high-churn — keep them in an in-memory store (e.g. Redis) with short TTLs and heartbeats, never the durable DB, and fan typing only to a channel's currently-open clients. Search is a decoupled subsystem: messages stream into an inverted-index cluster (e.g. Elasticsearch) partitioned by workspace, with per-user channel-membership ACL filtering at query time so private channels never leak. Capacity: 5B msgs/day ≈ 60k writes/sec to the log tier, trivially shardable by channel; the connection tier is sized by concurrent sockets (tens of millions), not message rate. Equally valid: a hybrid that fans out on write into per-user inboxes for small channels and on read for huge ones, or a single ordered per-channel log that clients pull by sequence on reconnect.",
  rubric: [
    {
      key: "fanout-realtime",
      title: "Fanout & real-time delivery",
      weight: 30,
      criteria:
        "Real-time distribution scales with who's actually connected, not raw channel membership — a 100k-member channel with 5k online costs on the order of 5k socket writes, not 100k. Ordering within a channel/thread is well-defined (e.g. a monotonic per-channel sequence), delivery reaches a user's multiple devices consistently, and a reconnecting or offline member catches up by pulling everything after its last-seen sequence rather than replaying the live push. The candidate sizes the connection/session tier by concurrent sockets, separately from message rate.",
    },
    {
      key: "unread-state",
      title: "Unread counts & read state",
      weight: 30,
      criteria:
        "Per-user unread counts and read position are correct without storing per-message-per-user rows — read tracking is roughly O(1) (e.g. a last-read cursor against a channel sequence) rather than a row per (user, message). The candidate handles marking-read across devices and the cost of exact counts in very large channels versus an approximation.",
    },
    {
      key: "search",
      title: "Full-text search",
      weight: 25,
      criteria:
        "History search is a decoupled subsystem fed asynchronously, and query-time results respect each user's channel membership/ACLs so private content never leaks. The candidate addresses index partitioning (e.g. by workspace) and accepts that indexing lag is fine while live message delivery is not.",
    },
    {
      key: "presence-typing",
      title: "Presence & typing",
      weight: 15,
      criteria:
        "Presence and typing are treated as ephemeral, high-churn signals kept out of durable storage (in-memory with TTL/heartbeats), and their fanout is bounded to currently-interested clients rather than broadcast to all members. The candidate accepts these can be lossy or approximate.",
    },
  ],
  seniorAdditions: [
    "Hybrid fanout chosen by channel size: write into per-user inboxes for small channels, read-time fanout for huge ones",
    "Reconnect/resync: on reconnect a client pulls everything after its last-seen sequence rather than replaying a live stream",
    "Offline catch-up/backfill decoupled from the live push path so historical delivery never competes with real-time",
    "Edits/deletions propagate as tombstones to devices and to the search index so all copies converge",
    "Per-workspace rate limiting and mute semantics that affect unread (muted channels don't inflate the badge)",
  ],
  followUps: [
    "A channel has 100k members and 80k are online when someone posts — walk me through exactly what happens.",
    "A user has 500 unread channels. How do you compute their unread badge without 500 queries?",
    "Someone edits then deletes a message that's already been delivered and indexed — how does that reconcile across devices and search?",
    "How do you keep message ordering consistent when a user is on three devices that reconnect at different times?",
    "For a 100k-member channel, how do you show 'who's online' without a 100k-row scan every time it's opened?",
  ],
};
