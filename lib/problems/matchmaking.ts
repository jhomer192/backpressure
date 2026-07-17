import type { Problem } from "./types";

export const matchmaking: Problem = {
  id: "matchmaking",
  title: "Design a matchmaking system",
  blurb:
    "Pair players into fair matches by skill and latency — while the clock on their patience runs against the quality of the match.",
  prompt:
    "Design the matchmaking system for a popular online multiplayer game. Players click 'find match' and wait in a queue; the system groups them into matches — say two teams of five — that are fair (players of similar skill) and playable (low network latency between them), then hands the assembled match off to a game server. The central tension is that a perfectly fair, low-latency match might take a long time to assemble, but players hate waiting. Walk me through how the queue works and how you decide a group of players is a good enough match to start.",
  requirements: [
    "Group waiting players into matches of a fixed shape (e.g. two teams of five) that are balanced in skill and low in inter-player latency",
    "Maintain a skill rating per player that updates from match outcomes and reflects true skill over time",
    "Trade match quality against wait time: relax fairness/latency requirements the longer a player waits, so nobody waits forever",
    "Handle a live population that varies enormously by region, time of day, and game mode — thin pools must still produce matches",
    "The hard part: quality and wait time are in direct opposition, and the 'right' trade-off shifts with how many compatible players are actually in the queue right now",
  ],
  scale:
    "Tens of millions of daily players; hundreds of thousands concurrently in queue at peak across regions and modes; target queue times of tens of seconds to a couple of minutes; matches of ~10 players assembled continuously",
  referenceArchitecture:
    "Each player carries a skill rating maintained by a rating system (Elo-style, or a distribution-based one like Glicko/TrueSkill that tracks both a skill estimate and an uncertainty, which is important for new accounts and for team games where you must combine individual ratings into a team estimate). When a player queues, they enter a pool partitioned by the dimensions that must match hard — region/data-center proximity (for latency) and game mode — because it's pointless to consider matching a player in one region's mode-A queue with another region's mode-B queue. Within a pool, matchmaking is a search for compatible groups: find sets of players whose skills are close enough and whose pairwise latencies are low enough to form the required team shape, ideally also balancing the two teams against each other, not just clustering ten similar players. The core mechanism for the quality-vs-wait tension is a widening acceptance window: each waiting player has an acceptance range (skill delta, latency ceiling) that starts tight and expands the longer they wait, so early on the system holds out for a great match and, as patience runs out, it accepts a merely-adequate one — guaranteeing bounded wait at the cost of gradually lower quality. This makes the trade-off adaptive to pool density automatically: in a dense pool the tight window fills instantly; in a thin pool (off-peak, rare mode, top 0.1% of skill where few peers exist) the window widens until a match forms. Architecturally, players in queue are state in a fast in-memory store; a matchmaker process (per pool/region, so the search space is local and horizontally shardable) repeatedly scans the pool and emits matches, typically bucketing players by skill band to avoid an O(n^2) all-pairs search over hundreds of thousands of players — you consider candidates within nearby bands and widen bands as wait grows. When a viable match is found, players are removed atomically (one player can't be placed in two matches — this is the key concurrency hazard), a game server is allocated in the appropriate data center, and the match is handed off; if a player declines or fails to connect, the rest are returned to the queue. Ratings update after the match from the outcome, moving winners up and losers down by an amount scaled by the surprise of the result and each player's uncertainty. Capacity: hundreds of thousands in queue is small data but latency-sensitive matching logic; the win is partitioning (region × mode × rough skill band) so each matchmaker searches a bounded, local set rather than the global population. Equally valid: continuous incremental matching vs periodic batch rounds (batch can optimize globally over a snapshot at the cost of a small fixed delay); different rating systems; explicit latency probing vs geo/data-center proxying; separate handling for parties/premade groups (which must be matched as a unit and balanced against solo queues). Non-negotiable: the acceptance criteria relax with wait so the pool density sets the trade-off, players are placed atomically into exactly one match, and skill and latency are both first-class constraints.",
  rubric: [
    {
      key: "quality-wait-tradeoff",
      title: "Quality-vs-wait trade-off",
      weight: 32,
      criteria:
        "The central tension is handled by making acceptance criteria adaptive: requirements start strict and relax as a player waits, so wait time is bounded and quality degrades gracefully rather than a player waiting forever for a perfect match or being thrown into a bad one instantly. A strong answer shows this automatically adapts to pool density — tight windows fill instantly in a dense pool and widen in a thin one — and reasons about the shape of the relaxation (how fast, floors on quality, worst-case wait). An adequate answer has a fixed threshold and a timeout fallback without the continuous relaxation. The weakest answers pick 'fair' or 'fast' and ignore that the right point depends on who's actually in queue.",
    },
    {
      key: "skill-rating",
      title: "Skill rating & match balance",
      weight: 25,
      criteria:
        "A rating system that updates from outcomes and produces balanced matches — not just ten similar players, but two teams balanced against each other. Distinguished by handling uncertainty (new/returning players whose skill is unknown should move fast and be matched cautiously), combining individual ratings into a team strength, and reasoning about what 'fair' means (close win probability). A senior notes rating systems that track a distribution/uncertainty rather than a single number, and the cold-start problem. A weak answer has a single number bumped by a fixed amount and clusters by proximity without balancing teams.",
    },
    {
      key: "pool-density-thin",
      title: "Population, pools & thin-queue behavior",
      weight: 23,
      criteria:
        "The design partitions the queue by the constraints that must hold (region/latency and mode) and copes with wildly varying pool density — peak vs off-peak, popular vs rare modes, and the extreme skill tails where almost no peers exist. A strong answer explains how thin pools still produce matches (window widening, merging adjacent skill bands or regions as a last resort, accepting higher latency or looser balance) and the resulting quality hit, and connects partitioning to keeping the match search bounded rather than global. A weak answer assumes a fat homogeneous queue and has no story for the top-0.1% player at 3am.",
    },
    {
      key: "matching-mechanics",
      title: "Matching mechanics, concurrency & handoff",
      weight: 20,
      criteria:
        "The actual assembly is sound: an efficient search over the pool (skill-banding/bucketing rather than all-pairs over hundreds of thousands), players placed into exactly one match atomically (the double-booking hazard is recognized), and a clean handoff to an allocated game server in the right data center with a fallback when someone declines or fails to connect. Latency is treated as a real constraint (data-center proximity or probing), not an afterthought. A weak answer hand-waves 'match similar players' with no concurrency safety or O(n^2) blindness, and forgets the server-allocation/decline path.",
    },
  ],
  seniorAdditions: [
    "Batch/round-based matching over a queue snapshot to optimize match quality globally (a small fixed delay buys a better assignment than greedy incremental pairing), and reasoning about when the batch window is worth it",
    "First-class party/premade support: a group of friends must be matched as a unit and balanced against solo players and other parties, which distorts both skill estimation and fairness",
    "Backfill and mid-match churn: replacing a player who leaves without re-queuing everyone, and how disconnects/dodges are penalized without wrecking ratings",
    "Anti-smurf / secondary matchmaking signals beyond raw rating (recent performance, account age, calibration matches) so a fresh account of a strong player doesn't stomp beginners",
    "Explicit latency measurement and server placement optimization (choosing the data center that minimizes the max/median ping across the matched group), and separate quality knobs for casual vs ranked modes",
  ],
  followUps: [
    "A top-500 player queues at 4am in a small region. There are almost no peers online. What does your system actually do, second by second?",
    "Two matchmaker processes both try to place the same player into different matches at the same instant. What prevents them, and what happens if it slips through?",
    "How does a player's acceptance window change over 90 seconds of waiting, and what stops quality from degrading to garbage?",
    "A five-person party of mixed skill queues together. How do you rate them and who do you match them against so it's fair?",
    "Would you match continuously (place a match the moment one exists) or in periodic batches? What does each get wrong?",
  ],
};
