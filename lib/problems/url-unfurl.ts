import type { Problem } from "./types";

export const urlUnfurl: Problem = {
  id: "url-unfurl",
  title: "Design a link preview (unfurl) service",
  blurb:
    "Fetch a stranger's URL, pull out a title and image, and do it without letting that URL attack your own network.",
  prompt:
    "Design the link preview service behind a product like Slack, Discord, or iMessage. When a user pastes a URL, the system fetches that page, extracts a preview — title, description, thumbnail image — and shows a rich card. It has to be fast, it has to cache aggressively because the same links get pasted constantly, and it has to be safe: you're making your servers fetch arbitrary user-supplied URLs, which is a security minefield. Walk me through fetching, extracting metadata, caching, and — critically — how you stop a malicious URL from turning your fetcher into a weapon.",
  requirements: [
    "Accept a user-supplied URL, fetch the remote page, and extract preview metadata (title, description, image)",
    "Cache previews so the same URL isn't re-fetched repeatedly",
    "Bound every fetch with strict timeouts and size limits",
    "Defend against SSRF and other abuse from fetching attacker-controlled URLs",
    "The constraint that makes it hard: you are deliberately making server-side requests to arbitrary URLs chosen by untrusted users, so the fetcher is an attack surface (SSRF into internal networks, redirect tricks, huge/slow/malicious responses) — safety, not throughput, is the central design problem",
  ],
  scale:
    "Millions of messages/day containing links; heavy duplication (the same viral link pasted thousands of times); fetch of a third-party site can be slow or hang; previews must render in well under a second when cached; remote hosts are untrusted and some are hostile",
  referenceArchitecture:
    "This looks like a simple fetch-and-parse but the whole difficulty is safety and isolation, because you're executing outbound requests to attacker-chosen URLs. The flow: a URL comes in, you check a cache keyed by normalized URL — since the same links are pasted constantly, cache hit rate is high and most requests never fetch at all. On a miss, a fetcher retrieves the page, but every step is a security control. SSRF defense is the core: resolve the hostname and reject requests to private/internal/link-local/metadata IP ranges — and do it in a way that survives DNS rebinding (validate the IP you actually connect to, not just the name), follow redirects manually and re-validate the target of every hop (a public URL can 302 to http://169.254.169.254/ or an internal host), and ideally run the fetchers in an isolated network segment/egress proxy with no route to internal services so a bypass still hits nothing. Every fetch is bounded: connect/read timeouts so a slow-loris page can't tie up a worker, a max response size so a multi-gigabyte body can't exhaust memory (stream and abort past the cap), and content-type checks. Extraction parses HTML for Open Graph/Twitter-card/meta tags to get title/description/image; the candidate treats the fetched HTML as hostile input. Thumbnails are re-fetched (with the same SSRF/size/timeout controls), and typically re-hosted/resized rather than hot-linked. Because fetches are slow and unreliable, the fetch is best done off the request's critical path — enqueue and render the card asynchronously, or serve cached-or-placeholder immediately. Caching: store the extracted preview (not the raw page) with a TTL, negative-cache failures so a dead link isn't retried on every paste, and dedupe concurrent fetches of the same URL (request coalescing) so a viral link doesn't trigger a thundering herd of identical fetches. Rate-limit per user and per target domain to avoid being turned into a DDoS amplifier against someone else. Capacity: dominated by cache hit rate and the fetch fan-out to third parties; the hard part is the security envelope, not the QPS. Equally valid variations: synchronous fetch-with-tight-timeout vs. async enqueue-and-update; egress proxy/isolated netns vs. in-process IP allow/deny checks; re-host thumbnails vs. proxy them on demand.",
  rubric: [
    {
      key: "ssrf-safety",
      title: "SSRF defense & fetch isolation",
      weight: 35,
      criteria:
        "The candidate treats the fetcher as a hostile attack surface and defends it: blocking requests that resolve to private/internal/metadata address ranges, re-validating the target after every redirect hop, and defeating DNS-rebinding by validating the IP actually connected to — by any mechanism, ideally reinforced with network-level isolation so a bypass reaches nothing. A great answer names concrete attacks (redirect to a metadata endpoint, rebinding) and shows their design already stops them, rather than just saying 'validate the URL.'",
    },
    {
      key: "fetch-bounding",
      title: "Bounding untrusted fetches",
      weight: 20,
      criteria:
        "Every outbound fetch is strictly bounded — connect/read timeouts, a maximum response size enforced while streaming (abort past the cap), content-type limits — so a slow, hanging, or enormous response can't exhaust workers or memory. The candidate reasons about what a malicious server can do to a naive fetcher (slow-loris, giant body, tarpit) and how their bounds neutralize it, and keeps the slow fetch off the user's critical path.",
    },
    {
      key: "caching-dedup",
      title: "Caching, dedup & herd control",
      weight: 25,
      criteria:
        "Extracted previews are cached (not raw pages) with TTLs and high hit rates given heavy link duplication, failures are negative-cached so dead links aren't re-fetched every paste, and concurrent fetches of the same URL are coalesced so a viral link doesn't stampede the origin — by any mechanism. Strong answers quantify why cache hit rate dominates the design and how coalescing prevents a thundering herd on a hot link.",
    },
    {
      key: "extraction-abuse",
      title: "Metadata extraction & abuse limits",
      weight: 20,
      criteria:
        "Metadata is extracted from hostile HTML (title/description/image via standard preview tags) treating the input as untrusted, thumbnails are handled safely (re-fetched under the same controls, typically re-hosted/resized rather than hot-linked), and the service is rate-limited per user and per target domain so it can't be weaponized as a DDoS amplifier. The candidate handles the softer requirements coherently rather than assuming the fetched page is well-formed and friendly.",
    },
  ],
  seniorAdditions: [
    "Running fetchers in an isolated egress network/proxy with no route to internal services, so even a validation bypass hits a dead end (defense in depth, not just IP filtering)",
    "Request coalescing plus negative caching so a single viral or dead link generates one fetch, not thousands",
    "Per-domain rate limiting and politeness so the service can't be aimed as a reflected DDoS at a third-party site",
    "Re-hosting and re-encoding thumbnails to strip malicious payloads and control size, rather than hot-linking attacker-served images",
    "Handling sites that cloak or serve different content to bots, and deciding a policy for auth-walled or paywalled pages",
  ],
  followUps: [
    "A user pastes a URL that 302-redirects to http://169.254.169.254/. Walk me through every place your design has to catch that.",
    "The hostname passes your check, but by the time you connect, DNS has rebound it to an internal IP. What stops the request now?",
    "A malicious server accepts your connection and then sends one byte per second forever. What happens to your fetcher?",
    "A link goes viral and gets pasted 50,000 times in a minute, and it's a dead 404. How many times do you actually fetch it?",
    "Someone tries to use your preview service to hammer a small third-party website. How does your design refuse to be their weapon?",
  ],
};
