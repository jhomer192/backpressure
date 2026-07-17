import type { Problem } from "./types";

export const spotify: Problem = {
  id: "spotify",
  title: "Design Spotify (music streaming)",
  blurb:
    "Low-latency audio that starts instantly, playlists and library at scale, and downloads that work offline.",
  prompt:
    "Design the backend for a music streaming service like Spotify. Users browse a catalog of tens of millions of tracks, build and share playlists, and stream audio that should start playing almost instantly and never stutter. Premium users can download tracks for offline listening. The home screen surfaces personalized recommendations — daily mixes, 'made for you' playlists, and related artists. Walk me through how you'd build it: how audio is stored and delivered, how playlists and the user library work, and how offline and recommendations fit in.",
  requirements: [
    "Stream audio with near-instant start and no rebuffering across variable networks",
    "Browse a catalog of tens of millions of tracks; build, edit, share, and reorder playlists",
    "Offline downloads for premium users, respecting licensing (encrypted, expiring, revocable)",
    "Personalized recommendations and generated playlists (daily mixes, related artists)",
    "Constraint: audio delivery must be low-latency and cheap at massive read scale; the same popular tracks are streamed enormously",
  ],
  scale:
    "~500M users, ~100M tracks, hundreds of millions of streams/day, catalog is read-mostly, a small head of tracks accounts for a huge share of plays",
  referenceArchitecture:
    "Audio is the core delivery problem. Each track is transcoded once into multiple bitrates/codecs and split into small segments; the encoded segments live in a blob store and are served from a CDN/edge close to the listener with adaptive bitrate, so playback starts by fetching the first low-bitrate segment immediately (instant start) and steps up quality as the buffer fills. The head of the catalog is extremely hot and edge-cached with near-100% hit rates; the long tail is mostly cold but cheap to serve from origin on demand. Catalog metadata (tracks, albums, artists) is a read-mostly store, heavily cached, and drives browse/search. Playlists and the user library are per-user mutable data: a playlist is an ordered list of track references plus metadata, stored so reorders/edits are cheap and shared playlists are readable by others; keep it in a durable store partitioned by owner, with the track objects referenced, not copied. Offline downloads deliver the same encrypted segments to the device wrapped with DRM — the client caches them locally, and the license (decryption key) is time-limited and periodically revalidated so a lapsed subscription or unlicensed region loses access; downloads are revocable and expiring, never plaintext audio. Recommendations are a decoupled subsystem: batch/streaming pipelines build user taste profiles and track embeddings from listening history, and precompute daily mixes / 'made for you' playlists that are stored per user and refreshed on a cadence — served from cache, not computed per request. Playback events (starts, skips, completes) stream to analytics for royalties, recommendations, and play counts, entirely off the playback critical path. Capacity: streaming is dominated by CDN egress (petabytes), sized by concurrent streams and cache hit rate on the hot head; the app/API tier handles metadata, playlists, and serving precomputed recs. Equally valid: peer-assisted delivery for popular tracks, or client-side predictive prefetch of the next track in a playlist to hide start latency.",
  rubric: [
    {
      key: "audio-delivery",
      title: "Audio delivery & playback latency",
      weight: 35,
      criteria:
        "Audio is pre-transcoded into segmented multi-bitrate renditions and served from edge/CDN near the listener with adaptive bitrate, so playback starts near-instantly and adapts to network conditions without stutter. The candidate exploits the extreme popularity skew (a hot head cached at the edge, a cold long tail served cheaply) and keeps playback-event logging off the critical path.",
    },
    {
      key: "catalog-playlists",
      title: "Catalog, library & playlists",
      weight: 25,
      criteria:
        "Read-mostly catalog metadata is heavily cached and cleanly separated from mutable per-user data. Playlists/library store ordered references to tracks (not copies), make edits/reorders cheap, support sharing, and are partitioned sensibly (e.g. by owner). The candidate reasons about the read/write asymmetry between the catalog and user-owned data.",
    },
    {
      key: "offline-drm",
      title: "Offline downloads & licensing",
      weight: 20,
      criteria:
        "Offline works by caching encrypted segments on-device under a time-limited, revalidated license so access can expire or be revoked (lapsed subscription, region/licensing changes) and audio is never stored in the clear. The candidate treats licensing/DRM as a real constraint, not an afterthought, and handles the offline→online reconciliation of play data.",
    },
    {
      key: "recommendations",
      title: "Recommendations & personalization",
      weight: 20,
      criteria:
        "Personalized mixes/recommendations are a decoupled subsystem built from listening history and precomputed/refreshed on a cadence, served from cache rather than computed synchronously per request. The candidate connects playback signals back into the recommendation pipeline and accepts that recs can be stale while playback cannot.",
    },
  ],
  seniorAdditions: [
    "Client-side predictive prefetch of the next track in the current playlist/queue to hide start latency entirely",
    "Gapless playback and crossfade handled by client buffering strategy over the segmented delivery",
    "Peer-assisted or tiered delivery for the hot head to cut CDN egress cost",
    "Royalty-grade play accounting (a 'stream' has a definition — e.g. 30s threshold) with exactly-once-ish aggregation for payouts",
    "Regional catalog availability and licensing windows enforced at resolve time, including for cached offline content",
  ],
  followUps: [
    "A user taps play — walk me through everything that happens in the first 500ms to get audio out of the speaker.",
    "The same new hit track is being streamed by 10M people at once — what carries that load and what would break?",
    "A premium user downloads 5,000 songs then cancels their subscription mid-flight — what happens to that audio?",
    "How do you keep a shared playlist consistent when the owner and a collaborator edit it at the same time?",
    "How do daily mixes stay fresh without recomputing recommendations for 500M users every request?",
  ],
};
