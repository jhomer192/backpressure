import type { Problem } from "./types";

export const inventoryManagement: Problem = {
  id: "inventory-management",
  title: "Design an inventory management system",
  blurb:
    "Reserve stock across many warehouses without overselling, hold it while a checkout is in flight, and reconcile against what's physically on the shelf.",
  prompt:
    "Design the inventory system behind an e-commerce catalog. Each SKU has stock spread across multiple warehouses. When a customer adds an item to their cart or checks out, you place a hold/reservation on stock so two customers can't buy the last unit; if they abandon checkout, the hold must be released. When an order is confirmed, the reservation is committed and stock is decremented. The cardinal sin is overselling — promising a unit you can't ship — but its opposite, phantom stockouts (holding units you actually have and refusing sales), costs real money too. On top of this, the physical world drifts: items get damaged, miscounted, or found, so periodic physical counts must reconcile against your system's numbers. You also want fast reads of 'is this in stock?' across a huge catalog and high traffic.",
  requirements: [
    "Track stock per SKU per warehouse across many locations",
    "Reserve/hold stock at cart/checkout so concurrent buyers can't oversell the last unit",
    "Release holds on abandonment/timeout; commit and decrement on confirmed orders",
    "Never oversell under concurrent purchases; also avoid needlessly refusing available stock",
    "Reconcile system counts against periodic physical counts and correct drift",
  ],
  scale:
    "Millions of SKUs across tens of warehouses, high read traffic for availability checks, flash-sale bursts where thousands of buyers contend for the same hot SKU's last units, physical counts arriving in batches (cycle counts) daily/weekly",
  referenceArchitecture:
    "Available-to-promise for a SKU at a location is derived, not a single mutable number: on_hand minus active reservations. Reservations are the crux — placing a hold must be an atomic decrement-if-available against the authoritative stock for that (SKU, warehouse), so concurrent checkouts on the last unit are serialized and exactly one wins; a read-modify-write across replicas would oversell. This atomic conditional operation (compare-and-set / conditional update / row lock, per SKU-location partition) is what prevents oversell. Holds are time-bounded: a reservation carries a TTL/expiry so an abandoned cart's stock is automatically returned (either lazily — expired reservations don't count toward the total — or via a sweeper), which is what prevents phantom stockouts from stranded holds. On order confirmation the reservation is committed: on_hand is decremented and the hold retired, ideally recorded as an event/movement in an append-only stock-ledger so every change (receipt, reservation, commit, release, adjustment) is auditable and the current level is reconstructable. Multi-warehouse adds allocation: a request may be satisfiable only by splitting across locations, and the system picks which warehouse(s) to reserve from (nearest / cost / stock-balancing) — but each per-location decrement is still the same atomic guard. Reads ('in stock?') are high-volume and can be served from a cache/denormalized availability view that may be slightly stale — that's acceptable for browsing as long as the authoritative atomic check at reserve time is the real gate (show 'maybe in stock', confirm at hold). Reconciliation closes the loop with the physical world: cycle counts produce adjustment events that correct on_hand against reality, recorded as ledger adjustments (not silent overwrites) so drift is visible and explainable, and the system is designed to expect drift rather than assume its numbers are ground truth. Hot-SKU contention (flash sale on one item's last units) is a single-partition hotspot: the design must isolate and possibly serialize that key so it doesn't stall the catalog. Capacity: reads dominate and tolerate staleness; the reservation write path is where correctness lives and where a hot SKU concentrates load. Equally valid alternatives: atomic DB conditional update vs. per-SKU single-writer vs. an atomic counter store; lazy-expiry vs. sweeper for holds; strong per-location reservation with an eventually-consistent read view; event-sourced stock-ledger vs. mutable rows with an audit log.",
  rubric: [
    {
      key: "reservation-atomicity",
      title: "Reservation atomicity & oversell prevention",
      weight: 35,
      criteria:
        "Placing a hold is an atomic decrement-if-available against authoritative per-SKU-per-location stock, so under concurrent purchases of the last unit exactly one succeeds and the system never oversells. The candidate identifies the serialization point (by any mechanism — conditional write, lock, single-writer, atomic counter) rather than a read-then-write that can race. A great answer explains precisely why two simultaneous buyers of the last unit can't both win and how a hot SKU's contention is handled.",
    },
    {
      key: "holds-lifecycle",
      title: "Hold lifecycle & phantom-stockout avoidance",
      weight: 25,
      criteria:
        "Reservations are time-bounded and released on abandonment/timeout so stranded holds don't cause phantom stockouts, and confirmed orders commit the hold to a real decrement. The candidate treats available = on_hand − active_reservations rather than a single mutated number, and balances oversell risk against needlessly refusing available stock. A great answer defines expiry (lazy vs. swept) and what happens if a commit races an expiry.",
    },
    {
      key: "multiwarehouse-reads",
      title: "Multi-warehouse allocation & read scaling",
      weight: 20,
      criteria:
        "Stock is tracked per location with a coherent allocation strategy when a request spans warehouses, while high-volume availability reads are served from a fast, possibly slightly-stale view — with the authoritative atomic check at reserve time as the true gate. A great answer is explicit that browse-time staleness is acceptable but reserve-time correctness is not, and reasons about splitting an order across locations.",
    },
    {
      key: "reconciliation",
      title: "Reconciliation with physical reality",
      weight: 20,
      criteria:
        "Periodic physical/cycle counts reconcile against system numbers, and corrections are recorded as auditable adjustment events rather than silent overwrites, so drift is visible and explainable. The design assumes the physical world drifts and treats reconciliation as routine. A great answer records stock changes as an append-only movement ledger so any level can be reconstructed and a discrepancy traced.",
    },
  ],
  seniorAdditions: [
    "Available-to-promise computed from on_hand minus active holds minus in-transit/allocated, rather than one mutable quantity, so overselling is structurally impossible",
    "Hot-SKU isolation for flash sales (dedicated partition / single-writer / sharded counters) so one viral item can't stall availability for the whole catalog",
    "A stock-movement ledger (receipts, reservations, commits, releases, adjustments) as the audit source of truth, with current levels derived",
    "Backorder / oversell-by-policy modes where the business deliberately allows negative available, kept distinct from accidental oversell",
    "Reservation expiry that races safely with order commit (no double-release, no committing an already-expired hold), and idempotent commit on confirmation",
  ],
  followUps: [
    "Two customers click 'buy' on the last unit at the same instant on different servers. What guarantees only one succeeds?",
    "A customer holds the last unit in their cart and vanishes. How and when does that unit become available to others?",
    "A flash sale drives 5,000 buyers at one SKU's final 3 units in one second. What breaks, and how is that SKU isolated?",
    "A warehouse cycle count says you have 48 of a SKU but the system says 50. How does your design record and resolve that?",
    "Why is a cached 'in stock' badge on the product page acceptable, but a cached check at reservation time is not?",
  ],
};
