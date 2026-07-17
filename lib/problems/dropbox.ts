import type { Problem } from "./types";

export const dropbox: Problem = {
  id: "dropbox",
  title: "Design Dropbox (file sync + storage)",
  blurb:
    "Keep the same folder identical across every device while moving as few bytes as possible over the wire.",
  prompt:
    "Design a file sync service like Dropbox. A user installs it on several devices; a folder on each device stays in sync, so a file created or edited on one device shows up on the others. It should upload and download efficiently — a small edit to a large file shouldn't re-transfer the whole file — and it should handle the same file being changed on two devices at once without silently losing data. Focus on how files are stored and how changes propagate between devices.",
  requirements: [
    "Sync a folder's contents across multiple devices for a user",
    "Store files durably and let a device download the current state",
    "Transfer only what changed on an edit, not the whole file (delta/differential sync)",
    "Detect and resolve conflicts when the same file is edited on two devices concurrently",
    "The constraint that makes it hard: minimize bytes-on-the-wire and sync latency across hundreds of millions of users while never silently losing a version",
  ],
  scale:
    "Hundreds of millions of users, exabytes of stored data, files from KB to multi-GB, many devices per user, high edit rate — bandwidth cost dominates and dedup savings are enormous",
  referenceArchitecture:
    "The central idea is to split every file into chunks and store the file as an ordered list of chunk references rather than as a monolithic blob. Chunks are content-addressed — the chunk's ID is a hash of its bytes — which gives dedup for free (identical chunks are stored once, across a user and often across all users) and turns 'what changed' into 'which chunk hashes differ.' There are two distinct stores: a block/object store holding the immutable content-addressed chunks (durable, cheap, cache/CDN-frontable for downloads), and a metadata store holding the file tree, versions, and each file's chunk list. Sync works by the client computing local chunk hashes and diffing them against the server's manifest: only chunks whose hashes the server doesn't already have are uploaded, so a one-line edit to a huge file uploads a single changed chunk — that's the delta-sync win. Propagation to other devices needs a change-notification path: devices hold a long-poll / persistent connection to a notification service and, on a change, pull the updated metadata and then fetch only the missing chunks. Ordering matters — a monotonic version/sequence per namespace lets a device know it's up to date and detect that its base version is stale. Conflict handling falls out of versioning: if a device commits an edit whose base version is no longer current, that's a conflict, resolved by keeping both versions (a 'conflicted copy') rather than overwriting, because silent loss is unacceptable. Capacity: metadata operations vastly outnumber byte transfers, and content-addressed dedup plus delta sync is what makes exabytes and the bandwidth bill tractable. Equally valid alternatives: fixed-size vs. content-defined (rolling-hash) chunking — content-defined survives insertions without re-chunking everything after the edit; push notifications vs. long-poll; last-writer-wins vs. conflicted-copy vs. operational-transform/CRDT resolution depending on how much you trust automatic merges.",
  rubric: [
    {
      key: "chunk-dedup",
      title: "Chunking, content-addressing & dedup",
      weight: 25,
      criteria:
        "Files are decomposed into chunks addressed by their content so identical chunks are stored once and 'what changed' is a hash comparison, with metadata and block storage kept as separate planes. Strong answers reason about chunking strategy (fixed vs. content-defined) and why content-addressing gives both dedup and change detection.",
    },
    {
      key: "delta-sync",
      title: "Delta sync & bandwidth efficiency",
      weight: 20,
      criteria:
        "Only changed chunks cross the wire in either direction, so a small edit to a large file transfers a small delta — the client diffs local against server state before transferring. Great answers quantify the bandwidth win and handle the case where an insertion would shift every subsequent fixed-size chunk.",
    },
    {
      key: "sync-engine",
      title: "Multi-device sync engine",
      weight: 30,
      criteria:
        "Changes propagate to a user's other devices promptly via a notification/subscription path rather than polling blindly, and each device can tell whether it holds the current state using a monotonic version or sequence. Strong answers reason about ordering, what a device does on reconnect, and keeping this cheap given metadata ops dominate.",
    },
    {
      key: "conflict-consistency",
      title: "Conflict resolution & consistency",
      weight: 25,
      criteria:
        "Concurrent edits from two devices are detected (via version/base comparison) and resolved without silently discarding either version — e.g. preserving both — and the model for when the system is 'consistent' is stated. The candidate can defend their resolution policy against the alternative, state the convergence guarantee (all devices eventually reach the same file tree and no acknowledged version becomes unreachable), and name what a user actually experiences — e.g. a visible 'conflicted copy' rather than a silent overwrite.",
    },
  ],
  seniorAdditions: [
    "Content-defined (rolling-hash) chunking so inserting bytes mid-file re-uploads one chunk, not everything after the insertion point",
    "Cross-user global dedup with a security/privacy story (hash-based dedup can leak file existence) and how to mitigate it",
    "Batching and coalescing rapid successive edits so a file saved ten times a second doesn't produce ten sync rounds",
    "Bandwidth and battery awareness on the client — LAN sync between local devices, throttling, and resumable transfers on flaky networks",
    "Handling huge directories and moves/renames as metadata-only operations instead of re-uploading content",
  ],
  followUps: [
    "I insert one line at the top of a 2GB file. Exactly how many bytes go over the wire with your chunking scheme, and why?",
    "A device has been offline for a week and comes back online. Walk me through how it catches up and in what order.",
    "The same file is edited on my laptop and my phone while both are offline, then both reconnect. What does each device see afterward?",
    "Global dedup means I upload a file instantly if someone else already has it. What does that leak, and how do you handle it?",
    "Metadata operations dwarf byte transfers. How is your metadata store partitioned, and where's its hot spot?",
  ],
};
