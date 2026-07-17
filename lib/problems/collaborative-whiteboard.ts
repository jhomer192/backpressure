import type { Problem } from "./types";

export const collaborativeWhiteboard: Problem = {
  id: "collaborative-whiteboard",
  title: "Design a collaborative whiteboard (Figma/Miro)",
  blurb:
    "Hundreds of people dragging shapes on one enormous canvas — sync the edits, and never ship the whole board to anyone.",
  prompt:
    "Design a real-time collaborative whiteboard like Figma or Miro: an effectively infinite 2D canvas holding thousands of objects — shapes, sticky notes, images, connectors — that many people edit at once. Users drag objects around, resize them, edit their properties, and see everyone else's changes and cursors live. Boards can get huge, and a popular board can have hundreds of people on it simultaneously, most looking at different parts of it. Tell me how edits sync and converge, how you handle a board far too big to hold entirely on screen, and how you keep it real-time with that many people.",
  requirements: [
    "Many users concurrently create, move, resize, and edit properties of objects on a shared canvas",
    "Concurrent edits to objects converge consistently across all clients",
    "Show live presence: everyone's cursor and what they're selecting/dragging",
    "Support very large boards (thousands of objects) that no client holds entirely at once",
    "Stay real-time — sub-100ms-feeling — with hundreds of simultaneous users on one board",
  ],
  scale:
    "A single board can hold tens of thousands of objects and host hundreds of concurrent users; dragging emits high-frequency position updates (dozens/sec per active dragger); most users are viewing different regions of the board at any moment",
  referenceArchitecture:
    "Unlike a text document (one linear sequence), a board is a scene graph of independent objects, which changes the conflict problem: two people editing different objects never conflict, and the unit of concurrency is a single object's properties. So the model is per-object state where concurrent edits merge at the property level — last-writer-wins per field with logical timestamps, or a CRDT map per object — so two users moving two different shapes are trivially independent, and two users editing the same shape's different properties (one recolors, one resizes) both survive. Real-time transport is a persistent connection to a per-board coordinator that fans out mutations to connected clients; because drags emit dozens of position updates/sec, the transient drag stream is throttled/interpolated and treated as ephemeral (only the final committed position needs durability), keeping the durable op rate far below the wire rate. The distinctive hard part is board size: a board with tens of thousands of objects must not be shipped whole to every client. The canvas is spatially indexed (tiles / quadtree / spatial hash) so a client loads and subscribes to only the objects in its current viewport, streaming objects in and out as it pans/zooms — sync is viewport-scoped, not board-scoped. Presence (cursors, selections, live drag ghosts) is high-churn ephemeral state broadcast on the same channel but never persisted, and can be region-scoped so you only receive cursors near your view. Durability is a persisted scene (object states) plus a mutation log for history/undo; loading a board reads the snapshot for the requested region, not the entire board. Capacity: hundreds of users × dozens of updates/sec is a serious fan-out problem, mitigated by viewport-scoped subscriptions (you only get updates for objects you can see) and by collapsing the drag stream to its committed result. Equally valid: CRDT-per-object (Figma-style) or an authoritative server with per-property LWW; tile-based or quadtree spatial partitioning — the properties that matter are object-level convergence, viewport-scoped loading/sync, and an ephemeral high-frequency presence/drag channel separate from durable state.",
  rubric: [
    {
      key: "object-convergence",
      title: "Object-model conflict resolution",
      weight: 30,
      criteria:
        "The candidate models the board as independent objects and resolves conflicts at the object/property granularity — so edits to different objects never contend, and concurrent edits to one object merge sensibly (e.g. per-field LWW with logical clocks, or a per-object CRDT) rather than locking or last-writer-wins over the whole board. Separates a great answer: recognizing this is fundamentally different from linear-text merging because objects are independent, and reasoning about the genuinely concurrent same-object case.",
    },
    {
      key: "large-board-sync",
      title: "Large-board loading & viewport-scoped sync",
      weight: 30,
      criteria:
        "A board too large to hold at once is handled by loading and syncing only what a client can see: spatial partitioning/indexing (tiles/quadtree/etc.) so a client subscribes to its viewport and streams objects in/out as it pans, never fetching or receiving updates for the whole board. Separates a great answer: identifying that naive 'send the whole board and every edit to everyone' is what breaks at this scale, and scoping both initial load and the live update stream to the region.",
    },
    {
      key: "realtime-presence",
      title: "Real-time transport & high-frequency updates",
      weight: 20,
      criteria:
        "A persistent low-latency channel keeps it feeling instant, and the high-frequency drag/cursor stream is handled deliberately — throttled/interpolated and treated as ephemeral so only committed results are durable, keeping the durable write rate far below the wire rate. Presence is broadcast, high-churn, and lossy-tolerant, distinct from durable object state.",
    },
    {
      key: "persistence-scaling",
      title: "Persistence & per-board scaling",
      weight: 20,
      criteria:
        "The board is durable as a scene snapshot plus mutation log (supporting history/undo), and loading reads only the needed region rather than replaying everything. The candidate has a coherent fan-out story for hundreds of users on one board — an ownership/fan-out model — a coordinator that serializes a board's mutations, or object-identity ordering in a CRDT design — that doesn't collapse under the connection and broadcast load.",
    },
  ],
  seniorAdditions: [
    "Level-of-detail / culling: when zoomed out over thousands of objects, render and sync aggregates or simplified representations instead of every object",
    "A separate, lossy, unordered channel for cursors and live drag ghosts vs. an ordered durable channel for committed mutations — so presence spam never delays real edits",
    "Handling relationships that span objects (a connector between two shapes, grouping) where the clean 'objects are independent' assumption breaks and needs coordinated updates",
    "Interest management that scopes not just loading but the fan-out graph — you only receive updates for objects/regions you're subscribed to, bounding per-user traffic",
    "Offline/late-join reconciliation: a client rejoins and needs the current state of just its viewport, efficiently diffed against what it last saw",
  ],
  followUps: [
    "Two users grab the same sticky note at the same instant — one drags it left, one recolors it. What's the final state, and did anyone lose their change?",
    "A board has 40,000 objects and a user is looking at 30 of them. What data is on their machine, and what updates are they receiving?",
    "Someone drags a shape across the screen, emitting 60 position updates a second. How many of those hit durable storage, and how many hit the other 200 users?",
    "Why can't you just reuse the operational-transform text-editing approach here? What's different about a canvas?",
    "300 users are on one board. Where does the fan-out load concentrate, and what's the first thing to fall over?",
  ],
};
