import type { Problem } from "./types";

export const qrCodeService: Problem = {
  id: "qr-code-service",
  title: "Design a QR code service",
  blurb:
    "A printed code that never changes, pointing at a destination you can edit — and every scan is an analytics event you don't want to lose.",
  prompt:
    "Design a QR code service like Bitly's QR product or QR Code Generator. Users create QR codes that encode a link; when someone scans one, they're redirected to a destination, and the creator sees analytics — scan counts, time, rough location, device. The valuable feature is 'dynamic' codes: the printed QR image never changes, but the owner can edit where it points after it's already on a billboard or a product. Walk me through generating codes, the scan/redirect path, collecting analytics at scale, and stopping abuse.",
  requirements: [
    "Generate QR codes that encode a link and render as a scannable image",
    "On scan, redirect the user to the code's current destination with low latency",
    "Support dynamic codes: the destination can be edited after the code is printed, without changing the image",
    "Track scan analytics (count, time, location, device) per code",
    "The constraint that makes it interesting: a dynamic code means the QR must encode a stable indirection URL (never the destination itself), so the redirect is a read-hot lookup that also has to record an analytics event on every hit — a redirect service and an event-ingestion firehose fused on the same critical path",
  ],
  scale:
    "Millions of codes created; scans are extremely read-heavy and bursty (a code on a Super Bowl ad gets millions of scans in minutes); redirect must be fast (sub-100ms) since a human is waiting after scanning; analytics writes happen on every single scan; a printed code lives for years",
  referenceArchitecture:
    "The load-bearing decision is that a dynamic code must NOT encode its destination — the image encodes a short, permanent indirection URL on your domain (like a URL shortener's short link), and the mapping from that stable ID to the current destination lives in your datastore where the owner can edit it. This is what makes 'edit where a printed code points' possible, and it means the QR image is generated once from the stable ID and never regenerated when the destination changes. Generation: allocate a unique short ID (base62 over a counter/ID service, or hash), build the indirection URL, and render the QR image (this is deterministic and cacheable/CDN-able). The scan/redirect path is the hot path and mirrors a URL shortener's read side, but with a twist: every scan must also emit an analytics event. So on a scan you (1) look up ID→destination — fronted by a cache with a high hit rate given read skew and read-hot codes — and issue the redirect immediately, and (2) record the scan asynchronously: fire an event (scan time, geo from IP, device from user-agent, referrer) onto a queue/stream and aggregate out of band, so analytics never blocks or slows the redirect the human is waiting on. Dropping an analytics event is tolerable; making the human wait is not — that ordering is the key judgment. Analytics are rolled up (counts per code per time bucket, geo/device breakdowns) in a store suited to aggregation, since raw per-scan rows at this volume are expensive to query directly. Bursts are the reliability challenge: a code on a national ad gets millions of scans in minutes — the redirect cache and stateless horizontal scaling absorb reads, and the async event pipeline buffers the write spike so a burst can't take down the redirect. Abuse: because owners can change destinations after printing, a code advertised as benign can be re-pointed to malware/phishing — so destination changes should be scanned/reputation-checked, and generation/redirects rate-limited. Capacity: redirects are trivial compute but massive, bursty read volume plus an equal-volume async write stream; the design is a caching + async-ingestion problem. Equally valid variations: counter-based vs. hash-based ID; static codes (encode destination directly, no indirection, no edit, no per-scan write) offered alongside dynamic; time-series/OLAP store vs. pre-aggregated counters for analytics; edge redirect vs. central.",
  rubric: [
    {
      key: "dynamic-indirection",
      title: "Dynamic codes via stable indirection",
      weight: 30,
      criteria:
        "The candidate encodes a permanent indirection identifier in the QR image — never the destination itself — so the printed code stays fixed while the owner edits where it points, with the ID→destination mapping held in an editable store. A great answer states plainly why encoding the destination directly makes dynamic codes impossible, and treats the image as generated once and never reissued on a destination change.",
    },
    {
      key: "redirect-analytics-split",
      title: "Fast redirect with off-path analytics",
      weight: 30,
      criteria:
        "The redirect is the hot path and is kept fast for the waiting human, while the mandatory per-scan analytics event is recorded asynchronously and off the critical path — by any mechanism — so recording a scan never delays the redirect. The candidate makes the explicit judgment that a dropped analytics event is tolerable but a slow redirect is not, and can say what's lost if the async path drops events.",
    },
    {
      key: "read-scale-bursts",
      title: "Read scaling & scan bursts",
      weight: 25,
      criteria:
        "The redirect read path exploits read skew and read-hot codes with caching and stateless horizontal scaling, and the design survives a sudden massive scan burst (a code on a national ad) — the async write pipeline buffers the event spike so it can't topple the redirect. Strong answers quantify the burst, identify what saturates first, and show what absorbs it, plus how high-volume analytics are aggregated rather than queried as raw rows.",
    },
    {
      key: "generation-abuse",
      title: "Code generation & abuse prevention",
      weight: 15,
      criteria:
        "Codes get collision-safe unique IDs (deterministic, cacheable image generation), and the candidate addresses the abuse vector unique to dynamic codes: a code printed as benign can be re-pointed to malicious content, so destination changes warrant reputation/safety checks, with rate limiting on generation and redirects. The candidate handles these coherently rather than treating generation as trivial and ignoring the re-point risk.",
    },
  ],
  seniorAdditions: [
    "Offering static codes (destination encoded directly, no lookup, no per-scan write) alongside dynamic ones, and articulating the tradeoff — static can't be edited or measured but never depends on your service being up",
    "Pre-aggregated scan counters and time-bucketed rollups so a creator's dashboard doesn't scan billions of raw scan rows",
    "Malware/phishing re-check when an owner changes a live code's destination, since the printed image is a durable trust anchor they can weaponize",
    "Edge/CDN-served redirects and QR images so a globally-scanned code doesn't funnel every scan through one region",
    "Request coalescing / hot-key protection so a single viral code doesn't hammer the datastore behind the cache",
  ],
  followUps: [
    "A dynamic code is printed on a million flyers, then the owner wants it to point somewhere new. What actually changes in your system — and what doesn't?",
    "A code goes on a Super Bowl ad and gets 5 million scans in three minutes. What's the first thing that saturates, and what saves it?",
    "Recording the scan and redirecting the user both have to happen. Which goes first and why, and what happens if the other one fails?",
    "Someone creates a code, gets it printed on product packaging, then re-points it to a phishing site. How does your design limit the damage?",
    "When would you offer a static code that encodes the destination directly instead of a dynamic one, and what does the user give up?",
  ],
};
