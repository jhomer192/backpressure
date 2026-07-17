import type { Problem } from "./types";

export const safeBrowsing: Problem = {
  id: "safe-browsing",
  title: "Design a safe-browsing reputation service",
  blurb:
    "Tell a billion browsers whether a URL is dangerous in a millisecond — without shipping them the blocklist or learning what they browse.",
  prompt:
    "Design a safe-browsing service like the one a web browser uses: before navigating to a URL (or downloading a file), the client checks whether it's known-malicious — phishing, malware, an exploit host — and warns the user if so. It has to answer fast enough not to slow down browsing, cover a threat list of hundreds of millions of bad URLs that changes constantly as attackers move, and ideally not reveal to the service every URL the user visits. Walk me through how a client checks a URL and how the threat list stays fresh.",
  requirements: [
    "Given a URL or file hash, tell the client whether it's known-malicious, fast enough to sit in the navigation path",
    "Cover a large, constantly-changing threat list — hundreds of millions of bad URLs, updated as attackers register and abandon domains",
    "Keep freshness tight: newly-discovered malicious URLs must propagate quickly, and cleaned/false-positive entries must clear",
    "Preserve privacy: the service should not learn the full browsing history of every user from these checks",
    "The hard part: a per-URL network round trip on every navigation is both too slow and a privacy disaster, so most checks must be answered without revealing the URL or contacting the server",
  ],
  scale:
    "Billions of client devices; tens of billions of URL checks per day; a threat list of hundreds of millions of entries churning by millions/day; check latency must be effectively invisible (sub-10ms for the common case)",
  referenceArchitecture:
    "The overwhelmingly common case is 'this URL is safe', so the design optimizes for answering that locally, instantly, and privately. The server distills its threat list into a compact probabilistic membership structure (classically a set of hash prefixes / a Bloom-filter-style digest) and ships it to every client, updated incrementally. The client hashes the URL and checks it against this local structure: a miss means definitely-safe, answered with zero network calls and zero information disclosed — which is the vast majority of navigations. Only on a local hit (rare, and false-positive-prone by design) does the client contact the server, and even then it sends only a short hash prefix, not the URL, asking 'give me the full list of malicious hashes under this prefix'; the client then matches the full hash locally. So the server sees a truncated prefix shared by many possible URLs (k-anonymity), never the URL itself, and never hears about the safe majority at all. This is the whole privacy trick: push a lossy filter to the edge, and only escalate ambiguous cases with a query that's deliberately too coarse to identify the user's URL. Freshness is an update pipeline: threat intel (crawlers, ML classifiers, user/partner reports, sandboxes detonating files) feeds a curated list; clients pull incremental diffs on a short cadence so new threats propagate in minutes and false positives clear quickly. Server side is a straightforward high-QPS lookup tier — the prefix→full-hash mapping in a fast key-value store, heavily cached, fronted by a CDN for the filter downloads (the filter is identical for everyone, so it's cacheable at the edge). URL canonicalization matters on both sides: the same malicious page appears under many URL forms (host case, path encoding, trailing junk, IP vs host), so both client and server normalize identically or the membership check silently misses. File reputation is the same shape with a content hash instead of a URL, plus a path to submit unknown files for sandbox analysis. Capacity: tens of billions of checks/day is enormous, but pushing the common case to the client means the server only fields the rare hits — orders of magnitude less — and the filter distribution is a cacheable static-ish blob, not per-request compute. Equally valid: different membership structures (Bloom vs a delta-encoded sorted prefix set vs a cuckoo filter) trading size/false-positive rate/updatability; private-set-intersection / oblivious lookups for stronger privacy than prefix k-anonymity; severity tiers (phishing vs malware vs unwanted software) as separate lists. Non-negotiable: the safe common case is answered locally without disclosing the URL, and the list is kept fresh by design rather than a slow rebuild.",
  rubric: [
    {
      key: "local-prefilter",
      title: "Local probabilistic prefilter & latency",
      weight: 30,
      criteria:
        "The common 'safe' case is answered on the client with no network round trip, via a compact probabilistic membership structure pushed to the edge — so a definite-miss is instant and a hit is the rare escalation. A strong answer reasons about why a per-URL server call on every navigation is a non-starter (latency and privacy), sizes the local structure against a hundreds-of-millions-entry list, and accepts false positives (never false negatives) as the deliberate tradeoff that makes escalation rare. An adequate answer caches results or calls the server every time and misses that the point is to avoid the call. Naming the structure by category (probabilistic set membership) is expected; the reasoning about miss=safe, hit=verify is what separates strong from weak.",
    },
    {
      key: "privacy",
      title: "Privacy of the lookup",
      weight: 25,
      criteria:
        "The service does not learn the user's browsing history: safe URLs never reach it, and even on escalation the client reveals only something too coarse to identify the URL — a truncated hash prefix shared by many URLs (k-anonymity), matched to the full hash locally. Distinguished by explaining why sending the full URL or full hash would leak history, and the anonymity-set reasoning behind sending a prefix. A senior may reach for stronger private-lookup techniques and state their cost. A weak answer sends the URL (or a full unique hash) to the server and treats privacy as 'we use HTTPS'.",
    },
    {
      key: "freshness",
      title: "Threat-list freshness & update pipeline",
      weight: 25,
      criteria:
        "New malicious URLs propagate to clients quickly and stale/false-positive entries clear, via incremental diffs on a short cadence rather than a slow full rebuild — reasoning about the window between a threat being discovered and clients being protected, and the reverse window for un-flagging a cleaned or wrongly-flagged site. A strong answer connects update size/frequency to what clients can actually download continuously, and treats false-positive removal as a first-class freshness concern (a wrongly-blocked legitimate site is an outage). A weak answer has a static list or rebuilds infrequently with no story for fast propagation.",
    },
    {
      key: "canonicalization-scale",
      title: "Canonicalization, coverage & serving scale",
      weight: 20,
      criteria:
        "Identical malicious content under many URL forms is caught by normalizing URLs identically on client and server before hashing (encoding, host case, IP forms, tracking junk) — otherwise the membership check silently misses. The serving tier exploits that the filter is identical for everyone (edge/CDN-cacheable) and that pushing the common case to clients collapses server QPS to only the rare escalations, with capacity math that reflects that asymmetry. Extends coherently to file-hash reputation and unknown-file submission. A weak answer sizes the server for every check hitting it, or ignores that URL-form variation defeats naive hashing.",
    },
  ],
  seniorAdditions: [
    "Stronger private lookups than prefix k-anonymity (private set intersection / oblivious retrieval) with an honest account of the latency/compute cost versus the anonymity-set approach",
    "Severity and category tiers as separate lists (phishing vs malware vs unwanted software) so clients can apply different UX and update cadences, and so a noisy category can't blast the whole filter",
    "A false-positive fast-path: when a legitimate site is wrongly flagged it's effectively down for users, so an expedited de-listing and appeal pipeline is as important as fast flagging",
    "Defense against the filter being reverse-engineered or the escalation endpoint being abused to enumerate the blocklist, and rate/abuse controls on the prefix-query API",
    "The detection side feeding the list — crawlers, ML classifiers, sandbox detonation for files, partner/user reports — and how detection latency, not just distribution latency, bounds real-world freshness",
  ],
  followUps: [
    "The local filter says a URL might be bad. Exactly what does the client send to the server, and why can't the server tell which URL the user is visiting from it?",
    "A brand-new phishing domain goes live right now. Walk the path by which a user's browser starts blocking it — how many minutes, and what's the slowest link?",
    "Your probabilistic filter has false positives by design. Why is that acceptable here but a false negative would not be?",
    "A legitimate bank gets wrongly added to the list. What's the user impact and how fast can you undo it?",
    "The same phishing page is reachable at a thousand URL variations. How do you make sure your check catches all of them?",
  ],
};
