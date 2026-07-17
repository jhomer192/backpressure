import type { Problem } from "./types";

export const instagram: Problem = {
  id: "instagram",
  title: "Design Instagram (photo sharing)",
  blurb:
    "Get billions of photos in, store them affordably, and serve the right size fast — worldwide.",
  prompt:
    "Design the backend for a photo-sharing app like Instagram, focusing on the media. A user uploads a photo from their phone, and later that photo is viewed — at the right size, fast — by them and by their followers around the world. You need to ingest uploads reliably, store billions of photos durably and affordably, generate the various sizes and formats the apps need (thumbnails, feed size, full size), and serve them with low latency globally. There's also a feed of recent photos from people you follow, but I care most about how the media gets in, gets stored, and gets served. Design it.",
  requirements: [
    "Accept photo uploads reliably from mobile clients, including on flaky networks",
    "Store photos durably and cost-effectively at massive scale",
    "Generate multiple renditions (thumbnail, feed, full) and formats from each original",
    "Serve the right rendition with low latency to a global audience",
    "Constraint: billions of photos and 500M DAU mean storage cost and global read latency dominate",
  ],
  scale:
    "~500M DAU, billions of photos stored (petabytes, growing daily), each photo fanned into several renditions, globally distributed viewers",
  referenceArchitecture:
    "Split metadata from bytes. Photo bytes go into an object store (e.g. S3/GCS-style blob storage) built for durability (replication/erasure coding) and cheap capacity; a metadata DB holds photo_id → owner, storage keys, dimensions, and status, keyed for lookup. The upload path avoids streaming bytes through app servers: the client requests a pre-signed URL and uploads the original directly to object storage (resumable/multipart for large files on flaky mobile networks), then notifies the API that the upload landed. That write emits an event to an async transcode pipeline: workers pull the original and generate renditions — thumbnail, feed-width, full — plus modern formats (e.g. WebP/AVIF), strip/normalize EXIF, and write each rendition back under derived keys; this is decoupled so a slow transcode never blocks the upload, and the photo shows as 'processing' until ready. Serving is CDN-first: rendition URLs go through a CDN with edge caches near viewers, so the object store sees only cache misses; a naming/routing scheme maps (photo_id, size) → object key, and popular photos live entirely at the edge. Capacity is the crux: billions of photos × several renditions × hundreds of KB–MB = petabytes, so cost control matters — tier cold originals to colder storage, choose rendition sizes deliberately, and keep the CDN hit rate high to cap origin egress. The feed is a thin layer: fetch recent photo_ids from followed users (fanout covered elsewhere) and hydrate them into CDN rendition URLs. Equally valid: on-the-fly/lazy transcoding at an image-resizing edge service instead of pre-generating every rendition (trading read-time compute for saved storage), and erasure-coded custom blob storage (à la Facebook Haystack/f4) instead of a cloud object store to cut per-photo overhead.",
  rubric: [
    {
      key: "upload-ingestion",
      title: "Upload & ingestion",
      weight: 25,
      criteria:
        "Original bytes don't stream through application servers — clients write directly to durable storage (e.g. pre-signed/multipart upload) — and the upload is reliable on flaky mobile networks (resumable, idempotent, with an explicit 'landed' confirmation). The candidate separates the byte path from the metadata write and handles partial/failed uploads.",
    },
    {
      key: "durable-storage",
      title: "Durable, affordable storage",
      weight: 25,
      criteria:
        "Photos live in a purpose-built durable blob/object store separate from metadata, and the candidate does real capacity math (billions × renditions → petabytes) and addresses cost: tiering, rendition-size choices, per-object overhead. Storage cost and durability are treated as first-class constraints, not an afterthought.",
    },
    {
      key: "transcode-pipeline",
      title: "Transcode/rendition pipeline",
      weight: 30,
      criteria:
        "Rendition/format generation is asynchronous and decoupled from the upload request so transcode latency or failure never blocks ingestion, produces the right set of sizes/formats, and is retryable/idempotent. The candidate reasons about pre-generate-all versus resize-on-read and the storage/compute trade-off between them.",
    },
    {
      key: "cdn-delivery",
      title: "Global delivery",
      weight: 20,
      criteria:
        "Reads are served edge-first so origin storage sees mostly cache misses, and the right rendition for a request is resolved deterministically — a stable (photo_id, size) → object-key mapping driven by the request context (device pixel density, viewport, network, format support) — rather than resized on the origin per view. The candidate ties p99 latency and origin egress cost to cache hit rate for both viral-hot and long-tail photos, instead of assuming the origin can absorb read scale.",
    },
  ],
  seniorAdditions: [
    "Resize-on-the-fly at an image service for rarely-used renditions, pre-generating only the hot sizes to cut storage",
    "Client-side pre-upload compression and perceptual hashing to dedup identical images before they hit storage",
    "Content-safety/moderation and malware scanning inserted into the async pipeline before a photo goes public",
    "Immutable, versioned URLs so an edited or re-cropped photo invalidates cleanly at the edge instead of serving stale bytes",
    "Multi-region replication with read-locality, and graceful degradation to a lower rendition when the ideal one isn't ready",
    "Access control for private-account media — short-lived signed/tokenized rendition URLs so a follower-only photo can't be hotlinked past its audience, without destroying edge cacheability",
  ],
  followUps: [
    "A user on a subway uploads a 12MB photo and the connection drops at 70%. What happens?",
    "Do you generate every rendition up front or resize on demand? Defend the storage-vs-compute call at your scale.",
    "A celebrity posts and 10M people open it in 60 seconds. Where does that load actually land?",
    "What's your storage bill's biggest line item, and what's the first thing you'd do to cut it?",
    "A user re-crops an already-posted photo. How do the new renditions reach viewers without serving stale bytes?",
  ],
};
