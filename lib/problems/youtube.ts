import type { Problem } from "./types";

export const youtube: Problem = {
  id: "youtube",
  title: "Design YouTube (video on demand)",
  blurb:
    "Ingest a raw upload, fan it out into every bitrate, and stream it smoothly to billions — while counting views honestly.",
  prompt:
    "Design a video-on-demand platform like YouTube. A creator uploads a raw video file; later, viewers anywhere in the world watch it, and playback should adapt to their connection quality so it doesn't buffer. Viewers can see a video's title, description, and view count, and the view count should go up as people watch. Focus on the path from upload to smooth playback, and on serving reads at massive scale.",
  requirements: [
    "Accept large raw video uploads reliably",
    "Transcode each upload into multiple resolutions/bitrates for adaptive playback",
    "Stream video so playback adapts to the viewer's bandwidth without buffering",
    "Serve metadata (title, description, view count) and increment views as videos are watched",
    "The constraint that makes it hard: uploads are huge and transcoding is slow, yet playback must be instant and globally low-latency at billions of views/day",
  ],
  scale:
    "Petabytes of stored video, ~500 hours uploaded per minute, billions of views/day (tens to hundreds of thousands of concurrent streams/sec at peak), global audience",
  referenceArchitecture:
    "Separate the write pipeline (upload → transcode → store) from the read pipeline (stream + metadata), because they scale on completely different axes. Uploads go to an object store via resumable/multipart upload directly against the storage tier so the app servers never proxy petabytes; a completed upload emits an event onto a queue. A transcoding pipeline consumes that event and fans the raw file out into a ladder of renditions (e.g. 240p through 4K) plus per-rendition segmented outputs for adaptive streaming (HLS/DASH) — this is embarrassingly parallel, so it's a fleet of workers, often chunking one video across many workers to cut wall-clock time. Renditions and their manifests land back in the object store, which is the origin behind a CDN. Playback is CDN-served: the player fetches a manifest, then pulls small segments, and adaptive bitrate lets the client step down a rung when bandwidth drops — the origin sees only cache misses, so the CDN absorbs the billions of views. Metadata (title, description, counts) lives in its own database, read-heavy and cache-fronted. View counting is deliberately not a synchronous DB increment per play: emit a 'view' event to a stream, dedup/validate it (a play isn't a view until N seconds), and aggregate counts asynchronously, accepting approximate/eventually-consistent counts for popular videos. Capacity: transcoding is the compute cost center and is bursty, so the queue decouples upload spikes from worker capacity; storage is tiered (hot popular content vs. cold long-tail) to control cost. Equally valid alternatives: HLS vs. DASH; per-title encoding ladders vs. fixed ladders; pull-through CDN vs. pre-warming popular content to edges; exact sharded counters vs. probabilistic/approximate view counts.",
  rubric: [
    {
      key: "transcode-pipeline",
      title: "Upload & transcode pipeline",
      weight: 30,
      criteria:
        "Upload and transcoding are asynchronous and decoupled from playback: large uploads land in durable storage without proxying through app servers, and transcoding fans out into multiple renditions via a queue-driven worker fleet. Strong answers exploit parallelism (chunked transcode) and reason about the compute cost and burstiness being the bottleneck, not the storage.",
    },
    {
      key: "delivery-abr",
      title: "Storage, CDN & adaptive delivery",
      weight: 30,
      criteria:
        "Playback is served from an edge/CDN tier over a durable origin so the vast majority of read traffic never touches origin, and delivery is segmented so the client — reading a manifest and choosing which rendition's next segment to pull — adapts bitrate to measured bandwidth. Great answers put the bitrate decision on the client, connect read skew and global audience to cache hit rate and tiered hot/cold storage, and frame buffering as a client-adaptivity problem, not a bigger-server problem.",
    },
    {
      key: "view-counting",
      title: "View counting at scale",
      weight: 20,
      criteria:
        "View increments are off the playback critical path — aggregated asynchronously from an event stream rather than a synchronous per-play write to a hot row — with a concrete validity rule (a play counts only after N seconds watched, deduped per viewer/session) so the count means something. The candidate acknowledges the consistency tradeoff (approximate/eventually-consistent counts, especially for a viral video's hot counter) and names how they'd blunt trivial inflation.",
    },
    {
      key: "metadata-read",
      title: "Metadata & read scaling",
      weight: 20,
      criteria:
        "Metadata is stored and served independently of the video bytes, on a read-heavy, cache-fronted path that scales separately from the media pipeline. Strong answers keep the two planes decoupled and reason about capacity for the metadata read volume distinct from stream serving.",
    },
  ],
  seniorAdditions: [
    "Per-title / content-aware encoding ladders instead of a fixed ladder, trading transcode compute for bandwidth savings on the long tail",
    "Pre-warming or predictive pushing of newly popular content to edges before the view spike, rather than lazy pull-through",
    "Progressive availability — publishing lower renditions first so a video is watchable before the full ladder finishes transcoding",
    "Cost engineering: tiered/cold storage for the long tail, and dropping unwatched renditions for videos that never get traffic",
    "Handling a thundering-herd premiere: request coalescing at the edge and origin shielding when a brand-new video goes viral before it's cached",
  ],
  followUps: [
    "A 4-hour 4K upload arrives. Walk me through everything that happens before the first viewer can press play — and how soon can they?",
    "A brand-new video goes viral in minutes before it's cached anywhere. What protects your origin?",
    "How exact is your view count, and where precisely does the inexactness come from?",
    "A viewer's bandwidth drops mid-stream. What component decides to switch quality, and how does it know?",
    "Storage is your biggest cost. How do you decide what to keep hot, what to push cold, and what to re-encode or drop?",
  ],
};
