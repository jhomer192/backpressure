import type { Problem } from "./types";

export const storiesEphemeral: Problem = {
  id: "stories-ephemeral",
  title: "Design ephemeral stories (24-hour)",
  blurb:
    "Media that deletes itself after 24 hours, fanned to followers, with per-viewer 'seen' tracking at scale.",
  prompt:
    "Design the backend for ephemeral 'stories' like Instagram or Snapchat stories. A user posts a photo or short video that is visible to their followers for exactly 24 hours and then disappears. Followers see a tray of stories from the people they follow, tap through them, and the poster can see exactly who viewed each story. Some users have tens of millions of followers, so one story may need to be shown to a huge audience, and everything must reliably vanish at the 24-hour mark. Walk me through how you'd build it: upload and delivery of the media, the TTL/expiry and deletion, view tracking, and fanning stories out to followers.",
  requirements: [
    "Upload photo/short-video stories; deliver them quickly to viewers",
    "Exactly-24-hour visibility, then reliable expiry and deletion of the media and its references",
    "View tracking: the poster sees precisely who viewed each story (viewer list, not just a count)",
    "Fan a story out to a user's followers, including users with tens of millions of followers",
    "Constraint: reliable TTL/deletion and per-viewer 'seen' state at massive follower fanout",
  ],
  scale:
    "~500M daily story posters, billions of story views/day, some users with 10M+ followers, media a few MB each, everything expiring at 24h",
  referenceArchitecture:
    "Upload: story media goes to a blob store; images/videos are transcoded async into delivery renditions and pushed to a CDN so views are edge-served near the viewer — the story API returns references, never bytes. Each story object carries a hard expiry timestamp (created_at + 24h). Expiry is the defining constraint and is handled two ways together: (1) the media/metadata stores use native TTL so records auto-expire, and the CDN/URLs are signed with matching expiry so links die on schedule, and (2) a sweeper/reaper process reconciles — physically deleting blobs and purging references — so nothing lingers past 24h even if a TTL is missed; crucially, expiry is enforced at READ time too (a story past its timestamp is never served) so a delayed deletion never causes a leak. Fanout follows the same read-vs-write trade-off as timelines: for normal users, insert the story reference into followers' story-tray feeds on write (fan-out on write) so opening the app is a cheap read; for celebrity accounts with tens of millions of followers, fan-out on write is too expensive and volatile (it expires in 24h anyway), so their stories are pulled at read time when a follower opens the tray (fan-out on read) — a hybrid keyed on follower count. The tray merges pushed stories (normal follows) with pulled celebrity stories, ordered by recency/unseen. View tracking is the other scale problem: 'who viewed' is a per-(story, viewer) record, and at 10M+ viewers per story that's a large set — append viewer events to a per-story store (a set/stream) and show the poster a paginated, deduped viewer list; because it's ephemeral and read mainly by one person (the poster), it tolerates approximation on counts but should be accurate on membership, and it expires with the story. 'Seen' state for the viewer (which stories they've already tapped) is a per-user cursor/set so the tray shows unseen-first. Capacity: media is a CDN problem (hot for 24h then gone — cache churn is high but the working set is bounded by the last day); the interesting load is fanout and view-event ingestion (billions/day), both absorbed by async pipelines. Equally valid: fan-out on read everywhere with an aggressively cached tray, and TTL-native storage vs a scheduled reaper — most designs use both belt-and-suspenders.",
  rubric: [
    {
      key: "ttl-expiry",
      title: "TTL, expiry & deletion",
      weight: 30,
      criteria:
        "Reliable 24-hour expiry via defense in depth: automatic TTL on storage/links AND a reconciling sweeper, with expiry ALSO enforced at read time so a story past its timestamp is never served even if physical deletion lags. The candidate treats 'it must actually be gone' as a correctness requirement (media blobs, references, signed URLs all expire) rather than trusting a single mechanism.",
    },
    {
      key: "fanout",
      title: "Follower fanout",
      weight: 25,
      criteria:
        "Stories reach followers via a sensible read-vs-write fanout strategy, with an explicit hybrid for very-high-follower accounts (fan-out on read for celebrities, fan-out on write for the normal case) — the candidate recognizes that pushing to tens of millions of ephemeral inboxes is wasteful when the content lives only 24h, and merges pushed and pulled stories into one tray.",
    },
    {
      key: "view-tracking",
      title: "View tracking at scale",
      weight: 25,
      criteria:
        "The poster can see who viewed a story as an accurate, deduped, paginated viewer list even at millions of viewers — per-(story, viewer) membership is captured via an async event pipeline rather than a synchronous write per view blocking playback. The candidate reasons about the size of a 10M-viewer set, dedup of repeat views, and that this state is ephemeral and expires with the story.",
    },
    {
      key: "media-delivery",
      title: "Media delivery & seen state",
      weight: 20,
      criteria:
        "Media is transcoded async and served from edge/CDN near the viewer with references (not bytes) returned by the API, and the working set is bounded because content is hot for only 24h. Per-viewer 'seen' state is a cheap cursor/set driving unseen-first ordering of the tray. The candidate keeps view-event logging off the playback critical path.",
    },
  ],
  seniorAdditions: [
    "Belt-and-suspenders deletion: native TTL plus a reconciling reaper plus read-time expiry checks, with an audit that nothing survives past 24h",
    "Hybrid fanout tuned by follower count, and a fully cached tray so opening the app is one cheap read",
    "View-event ingestion as an idempotent stream so repeat views dedup and the viewer list is exact on membership, approximate on count",
    "Privacy controls (close-friends, block/hide-from) enforced at fanout and at read, and screenshot/replay signaling",
    "Bounded cache churn strategy given the entire working set rolls over every 24 hours",
  ],
  followUps: [
    "A story hits its 24-hour mark but a deletion job is backed up — how do you guarantee no one can still view it?",
    "A celebrity with 40M followers posts a story — do you push it to 40M trays or not, and why?",
    "The poster of a viral story wants the exact list of who viewed it — how do you store and serve 10M viewer records that vanish in a day?",
    "How do you show each follower an 'unseen stories first' tray without an expensive per-story query?",
    "The same viewer opens a story five times — how do you keep the viewer list correct and the count sane?",
  ],
};
