import type { Problem } from "./types";

export const auctionSystem: Problem = {
  id: "auction-system",
  title: "Design an online auction system",
  blurb:
    "Fan out live bids to thousands of watchers, keep the winning bid consistent under a stampede, and resolve the last-second snipe fairly.",
  prompt:
    "Design an eBay-style timed auction system. Sellers list items with a start time, an end time, and a starting price; buyers place bids that must beat the current high bid. While an auction is live, everyone watching a hot item should see the current price update in near-real-time. The hard part is the last few seconds: a popular item takes a flood of concurrent bids racing to be the winner, and you must pick exactly one legitimate winner, never accept a bid below the current price, never accept a bid after close, and tell losers promptly that they've been outbid. When the auction ends you must durably record the winner and notify both parties.",
  requirements: [
    "Accept bids only if they beat the current high bid and arrive before close",
    "Push current-price updates to everyone watching a live item in near-real-time",
    "Pick exactly one winner per auction, correct under a burst of concurrent bids at close",
    "Notify outbid bidders promptly and notify the winner and seller at close",
    "Support proxy/max bids (auto-bid up to a hidden ceiling) as a nice-to-have",
  ],
  scale:
    "Tens of millions of live listings, most quiet; a hot item can draw 10k+ concurrent watchers and hundreds of bids in the final seconds; bid decisions must feel instant (sub-second) and the winner must never be wrong",
  referenceArchitecture:
    "Bids for a single item are funneled to a single authority for that item so the 'is this bid valid and now-winning?' decision is serialized — e.g. per-item ordering via a partitioned log keyed by auction id, an actor/single-writer per hot auction, or an atomic compare-and-set (accept only if bid > current_high) in a strongly-consistent store. This serialization is what makes 'exactly one winner' and 'never below current price' hold under a stampede; a naive read-modify-write across replicas would accept two winners. Each accepted bid is appended to a durable, ordered bid history (the audit trail / source of truth), and the derived 'current high' is what clients see. Fan-out of price updates is decoupled from the bid decision: accepted bids publish an event that a real-time delivery tier (persistent connections — WebSocket/SSE — behind a pub/sub fanout) pushes to watchers; this path is best-effort and lossy-tolerant because the store, not the socket, is authoritative, and a client can always re-sync by reading current state. Auction close is driven by a reliable timer/scheduler that fires at end_time; closing atomically freezes the item (reject any later bid by comparing against the authoritative close, not wall-clock at the edge) and reads the final winner from the ordered history. Snipe handling is a policy on top: either a hard close (server clock is the single arbiter of before/after) or anti-snipe auto-extension (each late bid pushes end_time out), both of which only work because close-time comparison happens at the same serialization point as bid acceptance. Notifications (outbid, won, sold) are emitted as events and delivered async through a durable queue so delivery retries don't block bidding. Capacity: the global bid rate is modest, but load is extremely skewed to a few hot items at their final seconds — the design must isolate a hot auction (its own partition/actor) so one viral item can't stall others, and absorb the watcher fanout separately from the write path. Equally valid alternatives: single-writer actor vs. conditional-write in a transactional DB vs. per-item Kafka partition consumed serially; WebSocket vs. SSE vs. long-poll for delivery; hard-close vs. soft-close policy.",
  rubric: [
    {
      key: "bid-consistency",
      title: "Bid consistency & single winner",
      weight: 35,
      criteria:
        "Under a burst of concurrent bids on one item, exactly one winner is chosen, no bid below the current high is ever accepted, and no bid after close is accepted. The decision for a given item is serialized at a single authority (by any mechanism — single-writer, per-item ordered log, or atomic conditional write) rather than a read-modify-write that can race. A great answer states precisely where the ordering point is and why two simultaneous higher bids can't both win.",
    },
    {
      key: "realtime-fanout",
      title: "Real-time price fan-out",
      weight: 25,
      criteria:
        "Live price updates reach thousands of watchers of a hot item in near-real-time via a push/fanout tier over persistent connections, and this delivery path is decoupled from the authoritative bid decision — it can lose or lag a message without corrupting the outcome, and clients can re-sync from authoritative state. A great answer separates the fanout scaling problem (many readers) from the write-consistency problem (one writer) instead of conflating them.",
    },
    {
      key: "close-and-snipe",
      title: "Close timing & snipe handling",
      weight: 20,
      criteria:
        "Auction close is driven by a reliable timer, and the before/after-close decision is made against a single authoritative clock at the same point that accepts bids — so a last-millisecond bid is adjudicated unambiguously. The candidate has an explicit snipe policy (hard close vs. anti-snipe extension) and can justify it. A great answer notes that edge/client clocks can't be trusted for the close boundary.",
    },
    {
      key: "notifications-scale",
      title: "Notifications, durability & isolation",
      weight: 20,
      criteria:
        "Bid history is durably persisted as the source of truth; outbid/won/sold notifications are emitted as events delivered asynchronously so they never block the bid path, with retry on failure. The design isolates hot auctions so one viral item can't degrade the rest, and the capacity reasoning reflects the extreme skew toward a few items at their final seconds. A great answer distinguishes best-effort delivery from the durable record and handles duplicate/late notifications.",
    },
  ],
  seniorAdditions: [
    "Proxy/max-bid engine that auto-increments on the same serialization point, so competing auto-bids resolve deterministically without leaking the hidden ceiling",
    "Anti-snipe auto-extension as a first-class policy and its interaction with scheduled close and with watchers' displayed countdown",
    "Backpressure and hot-partition isolation so a single celebrity item's final-second flood can't starve the rest of the system",
    "Reconnect/re-sync protocol for the real-time tier (client fetches authoritative state on connect, then applies the event stream) to survive dropped sockets",
    "Fraud/shill-bidding controls and rate limiting on the bid path without adding latency to a legitimate bid",
  ],
  followUps: [
    "Two bidders submit higher bids in the same 5ms, on two different servers. Walk me through exactly how one and only one becomes the winner.",
    "A watcher's WebSocket shows a price that's already stale by the time they bid. What does your system do, and is that correct?",
    "How do you decide whether a bid landed before or after the close, and whose clock decides?",
    "One item goes viral and takes 90% of all bids in its final 10 seconds. What breaks, and how is that item isolated from the rest?",
    "How would you add proxy bidding (auto-bid to a max) without ever revealing someone's ceiling or double-charging the increment logic?",
  ],
};
