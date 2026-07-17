import type { Problem } from "./types";

export const mapsRouting: Problem = {
  id: "maps-routing",
  title: "Design Google Maps routing / ETA",
  blurb:
    "A billion-edge road graph where a fresh Dijkstra per request is far too slow, and traffic keeps moving the weights.",
  prompt:
    "Design the routing and ETA backend for a maps product. A user gives you an origin and a destination anywhere on the continent, and you return the fastest route and an estimated arrival time that reflects current traffic. Assume you already have the road network and a stream of live speed data; focus on how you compute routes fast enough to serve them interactively and how you keep the ETA honest.",
  requirements: [
    "Return a fastest-path route between any two points on a continental road network",
    "The returned ETA must reflect current live traffic, not just static speed limits",
    "Interactive latency — a route request returns in tens of milliseconds, not seconds",
    "Support alternate routes and rerouting when a user goes off-course",
    "The hard part: the graph has hundreds of millions of edges, so exploring it fresh per query is a non-starter at interactive latency",
  ],
  scale:
    "Road graph ~200M+ edges (continental); routing queries in the tens-to-hundreds of thousands per second at peak; live traffic updates continuously across millions of road segments; a single long cross-country route may span thousands of edges.",
  referenceArchitecture:
    "A plain Dijkstra/A* over a 200M-edge graph settles millions of nodes and takes seconds — orders of magnitude too slow — so the graph is preprocessed offline into a structure that lets a query touch only a tiny fraction of it. A common choice is Contraction Hierarchies: nodes are ranked and 'contracted', adding shortcut edges that skip unimportant vertices, so a query is a bidirectional search over a much smaller upward graph and returns in well under a millisecond. Transit-Node Routing goes further: precompute distances among a few thousand 'access' nodes so most long-distance queries reduce to a table lookup plus short local searches. This preprocessing is expensive (hours) but amortized across billions of queries. The wrinkle is live traffic: CH shortcut weights are baked from the metric they were built on, so changing edge costs can invalidate shortcuts. This is handled with customizable/dynamic variants — a fast 'customization' phase that recomputes shortcut weights for the current traffic metric on a cadence (e.g. minutes) while the topology-only preprocessing stays fixed — or by overlaying live deltas and repairing only affected cells/partitions. ETA is not just summed edge times: it's a prediction problem, combining current observed speeds with historical/time-of-day and day-of-week models per segment, plus turn/intersection penalties, so an ETA for a trip an hour long must predict what traffic will be when the driver actually reaches each segment. Serving is a fleet of stateless routing workers holding the (large, mostly read-only) prepared graph in memory, sharded or replicated by region, fronted by a load balancer; the traffic-customization pipeline pushes updated weights to workers out of band. Equally valid: Arc-Flags or CRP (Customizable Route Planning) with graph partitioning instead of CH, A* with landmarks (ALT) for a lighter preprocessing footprint, or hierarchical/tiled routing that stitches long routes from region tiles.",
  rubric: [
    {
      key: "preprocessing",
      title: "Precomputation vs. query-time work",
      weight: 35,
      criteria:
        "Recognizes that searching the raw graph per request cannot meet interactive latency at this edge count, and proposes offline preprocessing that makes a query touch a small fraction of the graph (e.g. contraction hierarchies, transit-node routing, arc-flags, or partition-based overlays). Can articulate the trade being made — heavy offline work and storage amortized across many cheap queries — and roughly why query cost drops by orders of magnitude.",
    },
    {
      key: "live-traffic",
      title: "Incorporating live, changing weights",
      weight: 30,
      criteria:
        "Confronts the tension that a structure precomputed on static weights is invalidated when traffic changes the costs, and has a coherent story for refreshing routing with live data without redoing the full expensive preprocessing per update — e.g. separating slow topology preprocessing from a fast periodic re-weighting/customization phase, or localizing repair to affected regions. Reasons about the freshness-vs-cost cadence rather than assuming edge weights are static.",
    },
    {
      key: "eta-model",
      title: "ETA estimation quality",
      weight: 20,
      criteria:
        "Treats ETA as a prediction, not a sum of current edge costs: blends live speeds with historical/time-dependent patterns, accounts for turn and intersection penalties, and — for long trips — predicts conditions at the future time the driver reaches each segment rather than assuming a frozen snapshot. Distinguishes 'fastest path found' from 'accurate arrival time'.",
    },
    {
      key: "serving",
      title: "Serving, scale, and rerouting",
      weight: 15,
      criteria:
        "A workable serving story for high query volume: the large prepared structure is kept query-ready in memory close to the compute, its footprint is reasoned about and drives how the fleet is replicated or partitioned, and refreshed weights are applied without disrupting in-flight queries or evicting the graph. Handles alternates and off-route rerouting as bounded re-queries rather than full recomputes.",
    },
  ],
  seniorAdditions: [
    "Separates a rarely-changing topology preprocessing phase from a minutes-cadence traffic customization phase, and pushes recustomized weights to workers without evicting the in-memory graph",
    "Handles the very-long-trip prediction problem explicitly with time-dependent edge costs, so the ETA integrates predicted future traffic along the route, not a single snapshot",
    "Discusses partitioning the continent so a live incident only triggers repair of the affected cells, bounding customization cost",
    "Adds route stability / hysteresis so minor traffic jitter doesn't flap the recommended route or bounce the ETA on every refresh",
    "Considers multi-criteria routing (avoid tolls/highways, truck restrictions, EV range) and how it multiplies the preprocessed metrics",
  ],
  followUps: [
    "A major highway closes right now. Walk me through exactly what has to change before the next query routes around it, and how long that takes.",
    "Your CH shortcuts were built on free-flow speeds. Rush hour hits. Why might the route you return no longer be optimal, and what do you do about it?",
    "For a 3-hour cross-country drive, why is summing current segment speeds wrong, and how would you make the ETA better?",
    "How much memory does your prepared graph take per worker, and what does that imply for how you shard the fleet?",
    "A user drives off your recommended route. Do you recompute from scratch? What makes rerouting cheaper than the original query?",
  ],
};
