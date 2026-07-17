import type { Problem } from "./types";

export const foodDelivery: Problem = {
  id: "food-delivery",
  title: "Design DoorDash (food delivery)",
  blurb:
    "Three parties, one order lifecycle, and a courier assignment that's timed to when the food is actually ready.",
  prompt:
    "Design a food delivery platform like DoorDash. A customer orders from a restaurant; the restaurant prepares the food; a courier picks it up and delivers it. You need to drive that order's whole lifecycle across all three parties, decide which courier to send and when, and show the customer an accurate, updating ETA. Any of the three parties can be slow, reject, or cancel.",
  requirements: [
    "Place and track an order across customer, restaurant, and courier",
    "Assign a courier to each order",
    "Estimate and continuously update the delivery ETA",
    "Coordinate the three parties through the full order lifecycle",
    "Stay correct when any party fails or cancels, at millions of orders/day",
  ],
  scale:
    "Millions of orders/day (tens of thousands concurrent at meal-time peaks), hundreds of thousands of active couriers, spiky demand, geographically distributed.",
  referenceArchitecture:
    "The order is a long-lived workflow orchestrated as a saga / state machine across three independent actors: customer (placed, paid), restaurant (accepted, preparing, ready), and courier (assigned, picked-up, delivered), with compensations for the many failure paths (restaurant rejects, no courier found, customer cancels, payment fails), so an order never strands in limbo. A dispatch service owns courier assignment: rather than greedily assigning the nearest free courier the instant an order is placed, it typically waits and solves a batched assignment (couriers ↔ soon-to-be-ready orders) as an optimization — minimizing total wait/travel, possibly batching multiple orders onto one courier — timed against predicted food-ready time so the courier arrives as the food is ready, not far before or after. Courier locations feed a geospatial index (as in ride matching) to find candidates. ETA is a model: predicted prep time (per restaurant/item/time-of-day) + assignment wait + travel time via routing, updated as each state changes. The three-sided data model is read-heavy (customers polling tracking) with a moderate write path; partition by geography/region. Capacity: millions/day averages only hundreds of orders/sec but is very spiky at meal times, so the hard part isn't raw throughput — it's the assignment optimization, ETA accuracy, and orchestrating failures across three parties without stranding orders or double-paying couriers. Equally valid: greedy assignment with continuous reoptimization vs. a periodic batch solve; a workflow engine vs. event-driven choreography.",
  rubric: [
    {
      key: "lifecycle",
      title: "Lifecycle orchestration across three parties",
      weight: 25,
      criteria:
        "The order is driven through a state machine that survives any party failing or cancelling: explicit transitions and compensations (restaurant rejects, no courier, customer cancels, payment fails) so an order never strands in limbo, and the candidate reasons about who owns the source of truth for order state — with transitions made idempotent so a duplicated or retried callback from a party (a restaurant firing 'ready' twice, a courier's app retrying) advances the order once rather than corrupting its state.",
    },
    {
      key: "dispatch",
      title: "Courier assignment / dispatch",
      weight: 30,
      criteria:
        "Assignment is treated as an optimization, not a naive nearest-free-courier grab: the candidate reasons about WHEN to assign (timed to food-ready), batching multiple orders per courier, and balancing courier supply against order demand — and can explain the cost of assigning too early or too greedily.",
    },
    {
      key: "eta",
      title: "ETA estimation",
      weight: 20,
      criteria:
        "ETA is decomposed into its real components (prep time, assignment wait, travel) and updated as the order progresses, with the candidate acknowledging its uncertainty and how a wrong ETA cascades — rather than a single static distance-over-speed guess.",
    },
    {
      key: "marketplace",
      title: "Marketplace scale & data model",
      weight: 25,
      criteria:
        "The three-sided model and its read/write patterns hold up at spiky meal-time load: geographic partitioning, the heavy read tracking path separated from the write path, and reasoning about demand spikes and supply shortfalls rather than assuming uniform traffic.",
    },
  ],
  seniorAdditions: [
    "Predictive pre-positioning of couriers ahead of the dinner rush based on forecast demand",
    "Multi-order route batching with correct pickup/dropoff sequencing per courier",
    "Real-time re-assignment when a courier cancels mid-delivery without restarting the whole order",
    "A read-optimized tracking view for customer polling, decoupled from the write path",
    "Idempotent courier payout triggered exactly once on delivery confirmation",
  ],
  followUps: [
    "Why not just assign the closest courier the moment the order is placed?",
    "The restaurant rejects the order after the customer paid and a courier is already en route — what happens?",
    "Your ETA said 30 minutes; prep actually took 50 — where does that error surface and how do you contain it?",
    "At the dinner rush there are more orders than couriers in one area — what does your system do?",
    "A courier accepts, picks up the food, then cancels — how do you recover the order?",
  ],
};
