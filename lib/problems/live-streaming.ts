import type { Problem } from "./types";

export const liveStreaming: Problem = {
  id: "live-streaming",
  title: "Design live video streaming",
  blurb:
    "One camera, ten million simultaneous viewers, and a hard choice between glass-to-glass latency and the ability to scale at all.",
  prompt:
    "Design a live video streaming system for a single massive event — think a world-cup final or a major product launch. One broadcaster's feed comes in, and millions of people watch it live at the same time, adapting to their own network quality. Viewers should see the event with as little delay as reasonable behind real time, and the stream shouldn't fall over when the whole audience shows up at once. Talk me through ingest, processing, and how you get one live feed out to that many people.",
  requirements: [
    "Ingest a single live broadcaster feed reliably",
    "Transcode the feed into multiple bitrates for adaptive playback",
    "Distribute the live stream to millions of concurrent viewers with adaptive quality",
    "Keep viewer-perceived latency behind real-time within an acceptable, stated bound",
    "The constraint that makes it hard: 10M+ people all watch the SAME stream at the SAME time, so per-viewer origin work is fatal — and lower latency directly fights scalability",
  ],
  scale:
    "Single event, 10M+ concurrent viewers globally, one ingest source; peak join is near-instantaneous (everyone tunes in for kickoff); target latency anywhere from ~2–30s depending on the protocol tradeoff chosen",
  referenceArchitecture:
    "There is one ingest and an enormous fan-out, and the whole design is governed by one tension: lower latency means less time to buffer/cache/replicate, which means it scales worse. Ingest takes the broadcaster feed (e.g. RTMP/SRT) into an origin, which transcodes it into an ABR ladder of bitrates. From there the two families diverge. The scalable default is segmented streaming (HLS/DASH): the live feed is cut into short media segments plus a rolling manifest, published to an origin, and served through a multi-tier CDN. The magic is that a segment is an ordinary cacheable file — 10M viewers requesting the same segment collapse into a handful of origin fetches because every edge caches it and serves its whole region from one copy. That's why it scales to tens of millions, but segment duration plus player buffering puts you seconds (often 10–30s) behind live. To cut latency you shorten segments or use chunked-transfer/LL-HLS, which raises request rate and cache pressure; to go truly real-time (sub-second) you move to WebRTC or similar, which is a per-viewer connection and does NOT trivially cache — scaling it to millions requires a tree/mesh of relaying media servers, far more infrastructure per viewer. So the real answer is: pick the latency target, then defend the distribution model it forces. Guard the origin with hierarchical caching / origin shielding so a cache-miss stampede on a fresh segment (all edges want segment N the instant it's published) doesn't hammer the origin — request coalescing at each tier. Capacity: the bitrate ladder times 10M viewers is enormous egress, so this is fundamentally a CDN-tiering and cache-efficiency problem, not a compute one. Equally valid alternatives: HLS vs. DASH vs. LL-HLS; segmented-CDN (scales, higher latency) vs. WebRTC/relay-tree (low latency, heavier per-viewer); with or without a DVR/rewind buffer.",
  rubric: [
    {
      key: "latency-scale-tradeoff",
      title: "Latency vs. scale tradeoff",
      weight: 30,
      criteria:
        "The candidate treats latency and scalability as directly in tension, picks a target, and defends the distribution model that target forces — articulating why segmented delivery scales but adds delay while real-time protocols cut delay at a steep per-viewer cost. A great answer reasons about where the seconds of delay actually come from.",
    },
    {
      key: "fan-out-distribution",
      title: "Massive fan-out & cache efficiency",
      weight: 35,
      criteria:
        "Millions of viewers of one stream are served without per-viewer origin work — the same content is cached, replicated, or relayed so a huge audience collapses into a handful of origin reads, by whatever topology the chosen protocol allows (an edge-cache hierarchy for segmented delivery, a relay/mesh tree for real-time). Strong answers quantify the egress problem — bitrate ladder × 10M viewers is the real number — and explain why this is fundamentally a caching/replication problem that a bigger origin cannot solve, because the bottleneck is fan-out reads, not origin compute.",
    },
    {
      key: "ingest-transcode",
      title: "Ingest & transcode ladder",
      weight: 20,
      criteria:
        "A single ingest feed is transcoded into an adaptive bitrate ladder so viewers on different networks each get a workable quality, and the ingest/origin path has a redundancy story since it's the single point everything depends on. Strong answers keep transcode once-per-stream (not per-viewer) and reason about the ladder.",
    },
    {
      key: "burst-reliability",
      title: "Join bursts & origin protection",
      weight: 15,
      criteria:
        "The design survives a near-simultaneous mass join and the thundering herd when a fresh segment is published — every edge wanting the same new segment at once — via request coalescing / origin shielding, and handles the single-origin failure risk. The candidate names what breaks first under the burst and what absorbs it.",
    },
  ],
  seniorAdditions: [
    "Redundant ingest and hot origin failover, since the single ingest is the one thing whose failure blacks out all 10M viewers",
    "LL-HLS / chunked-transfer to shave latency while keeping most of the CDN cacheability, as a middle path between segmented and WebRTC",
    "Regional/multi-CDN steering and pre-provisioning capacity before a scheduled event rather than autoscaling into the spike",
    "A DVR/rewind buffer and how it interacts with the live edge, plus synchronized playback so viewers aren't wildly out of sync during a shared moment",
    "Graceful degradation under overload — shedding to lower bitrates or capping the ladder region-by-region before the whole thing browns out",
  ],
  followUps: [
    "You quoted a latency number. Break it down for me — where does each second between the camera and my screen actually go?",
    "The instant a new segment is published, every edge in the world wants it at once. What stops that from crushing your origin?",
    "Your boss says 'make it sub-second for all 10M.' What has to change, and what does it cost you?",
    "The single ingest feed hiccups for three seconds. What do 10 million viewers experience, and how do you soften it?",
    "Kickoff happens and 8 million people press play in the same 10 seconds. What's the first thing that saturates?",
  ],
};
