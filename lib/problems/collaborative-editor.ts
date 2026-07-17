import type { Problem } from "./types";

export const collaborativeEditor: Problem = {
  id: "collaborative-editor",
  title: "Design Google Docs (collaborative editing)",
  blurb:
    "Many people typing into the same document at once — and every one of them must converge on the exact same text.",
  prompt:
    "Design a collaborative document editor like Google Docs. Multiple people open the same document and type into it simultaneously; each person sees others' edits appear in near real time, sees where everyone's cursor is, and — this is the part that has to be right — everyone ends up looking at exactly the same document, no matter what order their keystrokes happened to arrive in. Edits must be durable and the document's history recoverable. Walk me through how a keystroke travels from one user's screen to everyone else's, and how you guarantee they all converge.",
  requirements: [
    "Multiple users edit the same document concurrently and see each other's changes in near real time",
    "Concurrent edits are merged so all clients deterministically converge to the identical final document",
    "Show presence: who's here and where their cursor/selection is",
    "Persist the document durably and support version history / revert",
    "Clients on flaky networks can disconnect and reconnect without losing or corrupting their edits",
  ],
  scale:
    "Millions of documents; a hot document can have dozens of simultaneous editors; edits arrive as a stream of tiny operations (keystrokes) at high frequency per active user",
  referenceArchitecture:
    "Edits are modeled not as 'save the whole document' but as a stream of small operations (insert char at position, delete range) against a shared, versioned state. Concurrency is resolved by a merge algorithm that guarantees convergence regardless of arrival order: either Operational Transformation (a central per-document server sequences operations and transforms each incoming op against the ops it didn't see, so positions stay correct) or CRDTs (each character gets a stable, globally-ordered identity so concurrent inserts merge commutatively without a central sequencer). Both make merges deterministic; the trade-off is OT's simpler model but reliance on a server to order, vs CRDT's peer-friendliness at the cost of metadata/tombstone overhead. Real-time transport is a persistent connection (WebSocket) to a per-document coordinator — typically one server/actor owns a given hot document so operations are serialized and fanned out to the other connected clients. Each client keeps a local copy and applies its own edits optimistically, then reconciles with the server's authoritative order; on reconnect it replays the ops it missed by version number, so a flaky network catches up instead of corrupting. Durability comes from persisting the operation log plus periodic snapshots, so opening a document loads the latest snapshot and replays the tail rather than every op since creation; history/revert falls out of the op log or snapshots. Presence and cursors are ephemeral, high-churn, and can be lower-durability — broadcast through the same channel but not written to the durable log, and cursor positions are transformed alongside edits so they don't drift. Capacity: dozens of editors × high keystroke frequency is modest per-document throughput, so the system scales by partitioning documents across coordinators (each document is small and independent), not by making one doc faster. The genuinely hard part is the convergence guarantee under concurrent edits and offline/reconnect — get the merge algorithm wrong and users silently see different text. Equally valid: OT (Google's actual approach) or CRDT (e.g. Yjs/Automerge); server-authoritative or more peer-to-peer — the non-negotiable property is deterministic convergence.",
  rubric: [
    {
      key: "convergence",
      title: "Conflict resolution & convergence correctness",
      weight: 35,
      criteria:
        "The heart of the problem: concurrent edits merge to a single identical document on every client regardless of arrival order, via a principled convergence scheme — not ad-hoc last-writer-wins that silently loses characters. The mechanism is the candidate's to choose (e.g. operational transformation, CRDTs, or server-side total-ordering with rebase); what matters is they can explain why it converges (transforming against concurrent ops, commutative op identities, or a defended total order) and grasp intention-preservation, not just 'the server picks an order'. Separates a great answer: naming the failure mode of the naive approach and how theirs avoids it.",
    },
    {
      key: "realtime-session",
      title: "Real-time transport & session model",
      weight: 25,
      criteria:
        "A persistent low-latency channel with a clear ordering/fan-out model for a hot document — commonly a coordinator that serializes and broadcasts ops, or op-identity ordering in a CRDT design — and clients apply their own edits optimistically then reconcile with the agreed order. Reconnection is handled by version/sequence so a client that dropped offline catches up on exactly the ops it missed, without duplication or loss.",
    },
    {
      key: "persistence-history",
      title: "Durability, history & load performance",
      weight: 20,
      criteria:
        "The document is durable as an operation log and/or periodic snapshots such that opening it is fast (load snapshot + replay tail, not replay-from-genesis), and version history / revert falls out of that representation. The candidate reasons about compaction/snapshotting so the op log doesn't grow unbounded.",
    },
    {
      key: "presence-scaling",
      title: "Presence & scaling model",
      weight: 20,
      criteria:
        "Presence and cursors are treated as ephemeral high-churn state (broadcast, not durably logged like edits) and cursor positions stay correct as text shifts underneath them. Scaling is by partitioning independent documents across coordinators rather than making one document faster, with a sensible answer for how a hot doc's editors all reach the same owner.",
    },
  ],
  seniorAdditions: [
    "Honest handling of offline editing: a client edits disconnected for an hour, then rejoins — the merge algorithm reconciles the divergence without clobbering others' work",
    "Snapshot + op-log compaction strategy so load time and storage stay bounded as a document accumulates millions of edits",
    "Rich-text/structure (not just a flat character sequence) and how formatting and embedded objects merge under the same scheme",
    "Access control and edit-permission enforcement at the coordinator without adding a hop to every keystroke",
    "Undo that is per-user and collaboration-aware (undo my change, not the last global change) — a classic OT/CRDT hard case",
  ],
  followUps: [
    "Two users place their cursor at the same spot and both type a character in the same instant. What does everyone end up seeing, and why is it the same for all of them?",
    "A user edits offline on a plane for two hours while others edit the live doc. They reconnect. Walk me through the merge.",
    "Your naive first instinct is 'each edit sends the whole document and last write wins.' Concretely, what breaks?",
    "A document has 5 million historical operations. How long does it take to open, and how do you make that fast?",
    "How do you implement undo so that hitting Ctrl-Z undoes MY last edit and not whatever my collaborator just typed?",
  ],
};
