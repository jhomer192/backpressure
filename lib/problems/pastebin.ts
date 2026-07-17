import type { Problem } from "./types";

export const pastebin: Problem = {
  id: "pastebin",
  title: "Design Pastebin",
  blurb:
    "Store big text blobs behind short keys, serve them read-heavy, and make millions of them expire on schedule without a nightly scan.",
  prompt:
    "Design a service like Pastebin. A user pastes a block of text — anything from a snippet to a large log dump — and gets back a short unique link. Anyone with the link can view the paste. Pastes can have a size limit and an expiration (they can be set to disappear after an hour, a day, a week, or never), and reads massively outnumber writes because a paste is created once and viewed many times. Focus on how you store and serve the text, enforce size limits, and make expiration work at scale.",
  requirements: [
    "Create a paste from a text blob and return a unique access key/link",
    "Serve a paste's content by its key with low latency",
    "Enforce a maximum paste size on write",
    "Support optional expiration/TTL, after which the paste is no longer accessible",
    "The constraint that makes it hard: blobs can be large (up to megabytes), there are hundreds of millions of live pastes, and reads dominate — so where the bytes live and how expiry is enforced both matter",
  ],
  scale:
    "~10M new pastes/day (~120 writes/sec), blobs up to ~10MB (typical ~10KB), read:write ~100:1 or higher, hundreds of millions of live pastes at any time, a large fraction with a TTL",
  referenceArchitecture:
    "The defining decision is NOT key generation (that's the easy part) — it's that the payload is a potentially large blob, so you don't stuff megabytes into a database row. Store the blob in an object/blob store and keep only metadata in the database: the access key, a pointer to the blob, size, creation time, and expiry. The access key is a short unique token (base62 of an allocated ID, or a random token with a uniqueness check) that maps to that metadata row. On write, enforce the size limit while streaming the upload — reject at the boundary rather than buffering a 1GB body into memory — then persist the blob and its metadata. Reads are the hot path and heavily skewed, so front the blob with a cache and/or CDN: popular pastes serve from the edge and never touch the blob store or DB, and because a paste is immutable, caching is trivial (no invalidation except on expiry/delete). Expiry is the interesting operational problem: with hundreds of millions of TTL'd pastes you don't want a giant sweeper deleting on the dot. Two composable techniques: lazy expiry — check the expiry on read and treat an expired paste as gone (or let a TTL-native store drop it) — plus background reclamation that garbage-collects expired blobs to reclaim storage, running continuously rather than as a thundering nightly job. Capacity: 120 writes/sec is trivial; the cost centers are blob storage volume (hundreds of millions × avg size) and read serving, which the cache/CDN carries. Equally valid alternatives: counter-based base62 keys vs. random tokens with collision retry; object store vs. a blob-capable store for the payload; TTL-native datastores that auto-evict vs. explicit lazy-check-plus-GC; edge CDN vs. an in-cluster cache tier for the read skew.",
  rubric: [
    {
      key: "blob-storage",
      title: "Large-blob storage strategy",
      weight: 30,
      criteria:
        "The payload is stored separately from its metadata so large blobs don't bloat the primary database, and the key maps to metadata that points at the blob. Strong answers justify the split with the blob-size and paste-count numbers and reason about storage volume as the real cost, not row count.",
    },
    {
      key: "expiry",
      title: "Expiration / TTL at scale",
      weight: 25,
      criteria:
        "Expiry is enforced so an expired paste is no longer served, in a way that doesn't rely on a single mass delete over hundreds of millions of rows — e.g. checking on access and reclaiming storage continuously in the background. A great answer separates 'stops being visible' from 'storage is reclaimed' and reasons about the lag between them.",
    },
    {
      key: "read-serving",
      title: "Read path & serving",
      weight: 25,
      criteria:
        "Reads exploit the heavy read skew and paste immutability — cache/edge serving so popular pastes avoid the blob store and DB — and the design is size-aware in how it delivers large blobs, streaming or range-serving them to the client rather than buffering a whole 10MB body per request. Strong answers note that because a paste never changes, cached copies need no invalidation (only expiry/delete), reason concretely about the hit rate the skew implies, and say where the long tail of cold pastes is served from.",
    },
    {
      key: "write-limits",
      title: "Key generation, size limits & write path",
      weight: 20,
      criteria:
        "Keys are unique and collision-safe, and the size limit is enforced without buffering an unbounded body into memory (e.g. streaming/early rejection). The candidate keeps key generation off the hot path and reasons about abuse (giant or spam pastes) rather than treating the write side as an afterthought.",
    },
  ],
  seniorAdditions: [
    "Streaming/multipart uploads and downloads so a multi-megabyte paste never has to be fully buffered in an app server's memory",
    "Continuous, incremental storage reclamation of expired blobs instead of a nightly delete storm, with metrics on reclaim lag",
    "Compression of text blobs at rest (text compresses heavily) to cut the dominant storage cost",
    "Abuse handling: rate limiting, malware/secret scanning, and quotas so the service isn't used as free hosting or a dead-drop",
    "Private/unlisted pastes with unguessable keys and an access-control story that doesn't undermine cacheability",
  ],
  followUps: [
    "Someone pastes a 10MB log file. Trace it from the HTTP request to bytes at rest — where does the size limit actually get enforced?",
    "You have 300 million pastes with TTLs. How do the expired ones stop being served, and separately, how does their storage get reclaimed?",
    "A paste hits the front page of a news site. What serves those millions of reads, and how many reach your blob store?",
    "Why not just put the paste text in a column in the pastes table? At what point does that hurt, and how would you notice?",
    "How do you keep keys unguessable for 'unlisted' pastes while still being able to cache them at the edge?",
  ],
};
