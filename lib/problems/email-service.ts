import type { Problem } from "./types";

export const emailService: Problem = {
  id: "email-service",
  title: "Design an email service (like Gmail)",
  blurb:
    "Durably storing billions of mailboxes while making each one instantly searchable — an ingestion pipeline feeding a read- and search-heavy store.",
  prompt:
    "Design an email service. It receives mail over SMTP from the outside world, stores it durably in each user's mailbox forever, and lets users read, search the full text of their entire mailbox, and send new mail. Messages have attachments, arrive in bursts, need spam filtering before they land, and should be grouped into conversation threads. A user opening their inbox or running a search expects it to be fast even if they have hundreds of thousands of messages.",
  requirements: [
    "Accept inbound mail over SMTP, filter spam, and deliver it into the right mailbox durably",
    "Store very large mailboxes durably and cheaply, including binary attachments",
    "Full-text search across a user's entire mailbox with low latency",
    "Group related messages into conversation threads",
    "Send outbound mail, tolerating remote servers that are slow, down, or greylisting",
  ],
  scale:
    "Billions of mailboxes, average mailbox many GB and growing, trillions of messages total; heavily read- and search-heavy, with delivery arriving in bursts and large attachments common",
  referenceArchitecture:
    "Inbound MX servers accept SMTP connections and hand each message to an ingestion pipeline through a durable queue, so a spike or a slow downstream never drops mail and delivery can be retried; the pipeline runs spam/virus classification, parses headers, computes the thread it belongs to, and writes it into the recipient's mailbox. Message bodies and especially attachments go to a blob/object store (attachments deduplicated by content hash so a memo mailed to 5,000 employees is stored once), while lightweight metadata (from/to/subject/date/flags/thread-id/blob-pointer) lives in a per-mailbox store partitioned by user so one mailbox's data is colocated and an inbox listing is a local scan. Search is a per-user inverted index updated as mail is delivered — partitioning the index by mailbox keeps a query scoped to one user's shard instead of a global index, and search latency is bounded by that user's corpus, not the world's. Threading groups messages by References/In-Reply-To headers with a subject+participant fallback. Outbound send enqueues to an MTA that owns retry/backoff/greylisting against flaky remote servers, keeping the user's send action fast. Capacity is dominated by storage (many GB × billions), so tiering cold mail to cheaper storage and deduping attachments matter more than compute. Equally valid: LSM-tree/key-value metadata store vs a sharded relational one, a log-structured mailbox format, or search served from the same store via secondary indexes rather than a separate index cluster.",
  rubric: [
    {
      key: "storage-scale",
      title: "Durable storage at scale",
      weight: 30,
      criteria:
        "Mailboxes are durable and partitioned per user so one mailbox's reads stay local, large binary attachments are separated from message metadata (blob/object store) rather than inlined, and the design confronts the storage-dominated cost — dedup, tiering cold mail, or equivalent — instead of assuming one row per message in one hot table.",
    },
    {
      key: "search",
      title: "Full-text search per mailbox",
      weight: 25,
      criteria:
        "Search is served from an index scoped to the individual mailbox (not a scan and not one global index everyone shares), so query latency scales with one user's corpus; the candidate addresses index freshness — how soon a just-delivered message becomes findable — and why per-user partitioning is the right cut.",
    },
    {
      key: "ingestion",
      title: "Ingestion & delivery pipeline",
      weight: 25,
      criteria:
        "Inbound delivery is decoupled through a durable buffer so bursts and downstream slowness don't lose mail, delivery is retryable and idempotent (a redelivered SMTP message doesn't duplicate), and outbound send is async so the user isn't blocked on flaky remote MTAs, backoff, or greylisting.",
    },
    {
      key: "spam-threading",
      title: "Spam filtering & threading",
      weight: 20,
      criteria:
        "Spam/abuse classification happens in the delivery path before mail lands (with a path for false-positive recovery, e.g. a quarantine rather than silent drop), and threading reconstructs conversations from reply headers with a sensible fallback — the candidate treats both as first-class, not afterthoughts.",
    },
  ],
  seniorAdditions: [
    "Content-hash deduplication of attachments and even identical bodies (bulk mail) so a broadcast to thousands costs one stored copy",
    "Storage tiering: recent mail on fast media, old mail on cheap cold storage, with search still spanning both",
    "Idempotent delivery keyed on message-id so SMTP retries and at-least-once queues don't create duplicate messages",
    "Incremental/near-real-time index updates with a clear consistency story for 'I searched and my email from 2 seconds ago isn't there yet'",
    "Sender-reputation, SPF/DKIM/DMARC verification, and rate limiting to defend both inbound spam and outbound abuse from compromised accounts",
  ],
  followUps: [
    "A user has 800,000 messages and searches 'invoice from 2019'. What exactly runs, and why doesn't it get slower as the mailbox grows to 2 million?",
    "The same SMTP message is delivered to you twice because the sender retried after a timeout. Where does the duplicate get caught?",
    "Your spam classifier flags a legitimate message. What happens to it, and how does the user ever get it back?",
    "A company emails a 20MB deck to all 10,000 employees. How much storage does that consume in your design, and why?",
    "You need to move a user's 15GB of cold mail to cheaper storage. How do you do it without their search or inbox breaking during the migration?",
  ],
};
