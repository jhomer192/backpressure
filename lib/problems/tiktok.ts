import type { Problem } from "./types";

export const tiktok: Problem = {
  id: "tiktok",
  title: "Design TikTok (For You feed)",
  blurb:
    "A never-ending personalized video feed: candidate generation, ranking, and instant playback of the next clip.",
  prompt:
    "Design the backend for TikTok, focusing on the 'For You' feed. A user opens the app and is served an endless stream of short videos, one after another, with no explicit follow graph required — the system decides what to show based on what it thinks they'll engage with. Creators upload short videos; viewers watch, like, comment, share, and swipe away (often within a second). The feed should feel instant — the next video is ready before the current one ends — and should adapt quickly to a user's behavior within a single session. Walk me through how you'd build the feed: how videos get uploaded and delivered, how candidates are generated, how they're ranked, and how it all stays fast.",
  requirements: [
    "Upload, transcode, and store short videos; deliver them for near-instant playback anywhere",
    "Generate a personalized, effectively endless feed per user without requiring a follow graph",
    "Rank candidate videos by predicted engagement and adapt within a session as the user watches/skips",
    "Capture engagement signals (watch time, like, comment, share, skip) and feed them back into ranking",
    "Constraint: feed must feel instant (next clip preloaded) and cold-start new users and brand-new videos sensibly",
  ],
  scale:
    "~1B+ users, hundreds of millions of feed requests/hour, millions of new videos/day, videos a few MB to tens of MB, engagement events in the millions/sec",
  referenceArchitecture:
    "Upload path: creators upload to a blob store; an async transcoding pipeline produces multiple bitrates/resolutions and thumbnails, and the encoded renditions are pushed to a CDN so playback is edge-served near the viewer with adaptive bitrate — the feed API returns manifest/URLs, never the bytes. The feed itself is a two-stage recommender. Stage 1, candidate generation: cheaply retrieve a few hundred to a few thousand candidate videos for a user from many sources — embedding/nearest-neighbor retrieval on a learned user vector, recent popular/trending pools, fresh-content pools for exploration, and optionally follows — reduced from a corpus of billions to a manageable set. Stage 2, ranking: a heavier model scores those candidates for this user by predicted engagement (watch-through, like, share probability) and the top ones are returned; ranking pulls precomputed video features and user features from a low-latency feature store. Feeds are served in batches (e.g. 5–10 videos) so the client can preload the next clip's manifest and first segment from the CDN before the current one ends — that preloading is what makes it feel instant. Engagement events stream in (watch time is the strongest signal) and update both online session state (so the feed adapts mid-session — e.g. recent skips/dwell nudge retrieval) and offline model training / user embeddings. Cold start: new users get popularity/diversity-heavy feeds until signals accrue; new videos are injected into exploration pools and given guaranced impressions so the model can learn their appeal. Dedup/seen-state ensures a user isn't re-shown recent videos. Capacity: the video bytes are a CDN problem (petabytes, edge-cached, hot videos have huge hit rates); the feed is a compute problem — candidate gen must be cheap (approximate retrieval) because ranking a billion videos per request is impossible, so the funnel (billions → thousands → tens) is the core design. Equally valid: fan-out-lite precomputed candidate pools refreshed periodically vs fully on-demand retrieval; the two-stage retrieve-then-rank funnel is the invariant.",
  rubric: [
    {
      key: "feed-algorithm",
      title: "Candidate generation & ranking funnel",
      weight: 35,
      criteria:
        "The feed is a multi-stage funnel: cheap retrieval narrows a huge corpus to a bounded candidate set, then a heavier model ranks those by predicted engagement — the candidate never proposes scoring the entire catalog per request. Retrieval draws on multiple sources (personalized/embedding, trending, fresh/exploration) and the candidate can justify why the cheap-then-expensive split is what makes it tractable at a billion-video corpus.",
    },
    {
      key: "video-delivery",
      title: "Video delivery & playback latency",
      weight: 25,
      criteria:
        "Uploads are transcoded asynchronously into multiple renditions and served from edge/CDN near the viewer with adaptive bitrate; the feed response returns references, not bytes. The candidate explains how the next clip is preloaded so playback feels instant, and reasons about caching skew (a few videos are massively hot) and storage of a huge, mostly-cold long tail.",
    },
    {
      key: "signals-adaptation",
      title: "Engagement signals & adaptation",
      weight: 25,
      criteria:
        "Engagement events (watch time above all, plus like/share/skip) are captured at high volume and fed back to influence future ranking, and the feed adapts within a session — not only via nightly retraining. The candidate distinguishes online/session-level adaptation from offline model/embedding updates, and handles seen-state so recent videos aren't repeated.",
    },
    {
      key: "cold-start-scale",
      title: "Cold start & scale",
      weight: 15,
      criteria:
        "Sensible handling of new users (popularity/diversity until signals exist) and brand-new videos (exploration pools / guaranteed impressions so the model can learn them), plus capacity reasoning that separates the CDN/bytes problem from the ranking/compute problem. Bonus for explicit exploration-vs-exploitation and diversity/freshness in the feed.",
    },
  ],
  seniorAdditions: [
    "Explicit exploration/exploitation balance and diversity injection so the feed doesn't collapse into a filter bubble",
    "A low-latency online feature store and near-real-time feature updates so watch signals affect the next batch, not tomorrow",
    "Guaranteed-impression / creator-fairness mechanics so new creators can break out and the corpus doesn't ossify around incumbents",
    "Multi-objective ranking (watch time vs shares vs long-term retention) and awareness of engagement-bait / clickbait failure modes",
    "Precomputed candidate pools refreshed asynchronously to keep p99 feed latency low under a request surge",
  ],
  followUps: [
    "A brand-new user with zero history opens the app — what's in their first feed and how does it improve by video ten?",
    "A new video has zero engagement — how does it ever get shown, and how do you avoid burying good content forever?",
    "Watch time is your top signal but it favors longer videos — how do you keep ranking honest?",
    "The next clip must be ready before this one ends — walk me through exactly what's preloaded and when.",
    "Ranking a billion videos per request is impossible — where exactly does the corpus get cut down, and how cheaply?",
  ],
};
