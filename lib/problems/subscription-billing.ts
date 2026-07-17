import type { Problem } from "./types";

export const subscriptionBilling: Problem = {
  id: "subscription-billing",
  title: "Design a subscription billing system",
  blurb:
    "Recurring charges, mid-cycle plan changes with correct proration, and a dunning machine that retries failed cards without ever billing twice.",
  prompt:
    "Design the billing backend for a SaaS with recurring subscriptions. Customers pick a plan billed monthly or yearly; they upgrade, downgrade, add seats, and cancel mid-cycle, and each change must produce a correct proration (credit the unused time, charge the new rate). On each renewal you generate an invoice and charge the card through an external payment gateway. Cards fail constantly — expired, insufficient funds, declines — so you need a dunning process that retries on a schedule and eventually cancels or downgrades if it never succeeds. Everything must be idempotent: a retried renewal, a duplicated webhook, or a double-clicked upgrade must never bill the customer twice or hand out a free upgrade. The output that matters is a correct, itemized invoice and a subscription whose state always reflects what the customer actually paid for.",
  requirements: [
    "Recurring renewal billing on each cycle with an itemized invoice per charge",
    "Correct proration on mid-cycle upgrades, downgrades, and seat changes",
    "Dunning: scheduled retries on failed charges, escalating to downgrade/cancel",
    "Idempotency so retries, duplicate webhooks, and double-submits never double-bill",
    "Subscription state that always reflects the paid-for entitlement",
  ],
  scale:
    "Millions of active subscriptions, renewals bursting at cycle boundaries (e.g. month start), amounts exact to the cent across multiple currencies, records retained for years for tax/audit and revenue reporting",
  referenceArchitecture:
    "A subscription is modeled as a state machine (trialing → active → past_due → canceled/…) driven by events, and money is recorded on an append-only, itemized invoice/ledger so every charge, credit, and proration line is auditable and balances are derived rather than mutated. Renewals are produced by a reliable scheduler that, at each cycle boundary, generates the invoice for the period, then attempts the charge through the external gateway. The charge is made idempotent end-to-end with a stable key (e.g. subscription id + billing period) so a retried renewal or a redelivered gateway webhook resolves to the same single charge instead of a second one — the same discipline as any exactly-once-effect-over-an-external-gateway problem: record intent, drive to a definite outcome, never assume success/failure on a timeout. Proration is computed deterministically from the plan change and the time remaining in the cycle: unused time on the old plan becomes a credit line, the new plan a charge line, and the net is applied either immediately or to the next invoice per policy — expressed as invoice line items, not by mutating a balance, so it's explainable and reversible. Plan-change operations themselves are idempotent (a double-clicked upgrade produces one change) and update entitlement only in step with what was actually paid, so a failed charge doesn't silently grant access. Dunning is a retry state machine on past_due invoices: on a failed charge the subscription moves to past_due and a schedule of retries fires (with backoff, and often timed to card-refresh patterns); each retry is the same idempotent charge; after exhausting retries the policy downgrades/cancels and adjusts entitlement. Because renewals bunch at cycle boundaries, the scheduler must spread/absorb the burst (queue-driven workers) and be exactly-once in effect even though jobs are delivered at-least-once. Availability posture favors correctness: better to delay a renewal than to double-charge. Capacity: throughput is modest on average but extremely bursty at boundaries, and correctness/idempotency dominate over raw QPS. Equally valid alternatives: proration-now vs. proration-on-next-invoice; event-sourced subscription vs. transactional state rows; webhook-driven vs. polling reconciliation of charge outcomes; smart/adaptive dunning schedules vs. fixed backoff.",
  rubric: [
    {
      key: "idempotency",
      title: "Idempotency & no double-billing",
      weight: 30,
      criteria:
        "Retried renewals, redelivered gateway webhooks, and double-submitted plan changes each result in at most one charge and one state change, enforced by a durable idempotency mechanism spanning the external gateway call — not just the client edge. The design never assumes success/failure on a charge timeout; it records intent and drives to a definite outcome. A great answer handles two identical operations racing concurrently and defines what the second sees.",
    },
    {
      key: "proration",
      title: "Proration & plan changes",
      weight: 25,
      criteria:
        "Mid-cycle upgrades, downgrades, and seat changes produce a correct proration — unused time credited, new rate charged — computed deterministically and expressed as auditable invoice line items rather than an opaque balance mutation. Entitlement changes only in step with what was actually paid. A great answer states the proration policy (immediate vs. next invoice), handles credit that exceeds the new charge, and keeps it reversible.",
    },
    {
      key: "dunning",
      title: "Dunning & failed-charge recovery",
      weight: 25,
      criteria:
        "Failed charges move the subscription to a past_due state and trigger a scheduled retry process with backoff that escalates to downgrade/cancel after exhaustion, with each retry idempotent. The candidate reasons about when to retry (card-refresh timing) and how entitlement/access tracks payment state through the recovery window. A great answer treats dunning as a first-class state machine and defines the terminal outcomes, not an ad-hoc cron.",
    },
    {
      key: "invoicing-ledger",
      title: "Invoicing, ledger & burst handling",
      weight: 20,
      criteria:
        "Charges, credits, and prorations are recorded on an append-only, itemized invoice/ledger that is auditable and where subscription state is a coherent, event-driven reflection of what was paid for. The renewal scheduler absorbs the cycle-boundary burst and is exactly-once in effect despite at-least-once job delivery. A great answer keeps money exact (integer minor units, currency) and can reconstruct exactly why a customer was charged a given amount.",
    },
  ],
  seniorAdditions: [
    "Money as integer minor units with explicit currency and defined rounding for proration splits, taxes, and discounts",
    "Smart/adaptive dunning (retry timing tuned to decline reason and card-refresh patterns) and pre-dunning card-expiry notifications to cut involuntary churn",
    "Webhook handling that is itself idempotent and tolerant of out-of-order/duplicate delivery from the gateway",
    "Tax, discounts/coupons, and credit balances as first-class, ordered invoice line items so the invoice is fully explainable and auditable",
    "Revenue recognition / reporting derived from the immutable invoice ledger, kept consistent with what was actually collected",
  ],
  followUps: [
    "A customer double-clicks 'upgrade' and both requests reach different servers. What guarantees one upgrade and one prorated charge?",
    "Your renewal charge to the gateway times out — you don't know if it succeeded. What does the system do before the next retry?",
    "A customer upgrades on day 10 of a 30-day cycle, then downgrades on day 20. Walk me through the exact line items on their next invoice.",
    "A card keeps failing. Describe your retry schedule, when you give up, and what happens to the customer's access at each step.",
    "The gateway redelivers a 'payment succeeded' webhook you already processed. How do you avoid marking the invoice paid twice or granting a second month?",
  ],
};
