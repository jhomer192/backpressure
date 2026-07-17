import type { Problem } from "./types";

export const cryptoExchange: Problem = {
  id: "crypto-exchange",
  title: "Design a crypto exchange",
  blurb:
    "A deterministic matching engine over custodied funds, where settlement crosses an irreversible blockchain you don't control.",
  prompt:
    "Design a centralized cryptocurrency exchange. Users deposit crypto (and fiat) into accounts you custody, trade pairs like BTC/USD on an order book, and later withdraw to external blockchain addresses. You must match buy and sell orders correctly and fairly, keep every user's balance exact so you can never let someone spend funds they don't have, and move value on and off external blockchains where confirmations are probabilistic, transactions are irreversible, and re-orgs happen. The two hard regions are the matching engine (deterministic, ordered, low-latency, never over-fills) and settlement/custody (crediting deposits only when they're truly final, and sending withdrawals exactly once without ever double-spending your own hot wallet).",
  requirements: [
    "Match limit/market orders on a per-pair order book with fair, deterministic ordering",
    "Keep per-user, per-asset balances exact; never let an order execute against funds not held",
    "Credit deposits only when the on-chain transaction is final enough, tolerating re-orgs",
    "Process withdrawals exactly once with no double-spend of custodied hot-wallet funds",
    "Maintain an auditable record reconciling internal balances against on-chain holdings",
  ],
  scale:
    "Hundreds of thousands of orders/sec at peak on hot pairs, balances exact to the smallest unit (satoshi/wei), funds held in custody worth far more than any single bug, on-chain confirmation latency from seconds to tens of minutes depending on the chain",
  referenceArchitecture:
    "Two subsystems with very different guarantees. (1) The matching engine: for each trading pair, orders are fed through a single deterministic sequencer so there is one canonical order of events, then matched in-memory against the book with strict price-time (or stated) priority. Determinism + single-writer-per-book is what makes fills correct and replayable: the same input sequence always produces the same fills, so the engine can be rebuilt from an append-only order/event log after a crash (event-sourced). Funds are checked at order-accept time against an available balance with the order's amount placed on hold/reserved, so the book can only ever match funds that exist — the balance ledger, not the book, is the authority on what a user can spend. Fills produce balance-movement events applied to a double-entry-style ledger (assets conserved, append-only, balances derived) which is the source of truth for who owns what internally. (2) Custody & settlement: deposits are detected by watching chain addresses; a deposit is only credited to the internal ledger after enough confirmations that a re-org is acceptably improbable, and the crediting is idempotent on the on-chain txid so a re-scan or re-org replay can't double-credit (and a re-org that unwinds a credited deposit must be reversible by a compensating ledger entry). Withdrawals are the dangerous direction: a withdrawal is an internal debit plus a signed on-chain send from a hot wallet, and the design must guarantee exactly-once broadcast — a request that times out mid-broadcast must not send twice (idempotency keyed by withdrawal id, careful nonce/UTXO management so two attempts can't both spend), and hot-wallet key access is isolated and rate/amount-limited with the bulk of funds in cold storage. A continuous reconciliation compares internal ledger totals per asset against actual on-chain holdings to catch drift, theft, or missed deposits. Exactly-once here is exactly-once *effect* across an irreversible external system you don't control, achieved with idempotency + confirmation thresholds + reconciliation, not a distributed transaction. Capacity: matching is latency- and throughput-critical and is kept in-memory per pair (partitioned by pair, hot pairs isolated); settlement is throughput-modest but correctness- and security-critical. Equally valid alternatives: in-memory event-sourced engine vs. an in-DB transactional matcher for lower-volume pairs; account-model (nonce) vs. UTXO-model handling for the send path; webhook/node-push vs. polling for confirmations; omnibus vs. per-user on-chain addresses.",
  rubric: [
    {
      key: "matching-engine",
      title: "Matching engine determinism & fairness",
      weight: 30,
      criteria:
        "Orders on a pair are matched in a single, deterministic, ordered sequence with a clear priority rule (e.g. price-time), so fills are fair, reproducible, and never over-fill. The engine's state is recoverable after a crash by replaying an ordered log rather than trusting mutable in-memory state alone. A great answer explains why a single sequencer per book is what prevents two conflicting fills and how throughput is met without sacrificing that ordering.",
    },
    {
      key: "balances-holds",
      title: "Exact balances & fund holds",
      weight: 25,
      criteria:
        "Per-user, per-asset balances are exact and authoritative, and an order can only ever match against funds actually held — amounts are reserved/held at accept time so the book cannot execute against money that isn't there. Balances are tracked as an append-only, conserved ledger with balances derived rather than mutated. A great answer separates the order book (matching) from the ledger (ownership) and can show a partial fill or a canceled order releasing its hold correctly.",
    },
    {
      key: "settlement-finality",
      title: "On/off-chain settlement & finality",
      weight: 30,
      criteria:
        "Deposits are credited only after a confirmation threshold that accounts for re-org risk, and crediting is idempotent on the on-chain transaction so re-scans or replays can't double-credit; a re-org that unwinds a credited deposit is reversible. Withdrawals achieve exactly-once broadcast — a timed-out/retried withdrawal never double-spends the hot wallet — via idempotency and careful nonce/UTXO handling. A great answer recognizes the blockchain is an external, irreversible system where exactly-once is exactly-once *effect*, not a transaction they control.",
    },
    {
      key: "custody-reconciliation",
      title: "Custody security & reconciliation",
      weight: 15,
      criteria:
        "Hot-wallet key access and send authority are isolated and limited, with the bulk of value in cold storage, and there is an ongoing reconciliation comparing internal ledger totals against actual on-chain holdings to detect drift, missed deposits, or loss. A great answer treats reconciliation as a routine correctness/security control and reasons about the blast radius of a compromised signing path.",
    },
  ],
  seniorAdditions: [
    "Confirmation thresholds chosen per chain from re-org probability and value at risk, not a fixed constant, and how a deep re-org is unwound in the ledger",
    "Hot/cold wallet split with automated sweeps, per-withdrawal and aggregate rate/amount limits, and least-privilege around signing keys (HSM/MPC)",
    "Self-trade prevention, fee accounting as ledger events, and how maker/taker fees settle atomically with the fill",
    "Nonce/UTXO management under concurrent withdrawals so two in-flight sends can't collide or double-spend, and stuck-transaction (fee-bump/replace) handling",
    "Market-data feed derived from the same ordered event stream so the public book, user fills, and internal ledger never diverge",
  ],
  followUps: [
    "A deposit gets 3 confirmations, you credit it, then the chain re-orgs and the transaction disappears. What does your system do?",
    "Your withdrawal broadcast call times out. You don't know if the transaction hit the network. How do you avoid both double-sending and stranding the user?",
    "Two market orders for the same pair arrive in the same microsecond on two servers. What guarantees a single, fair, reproducible match order?",
    "How do you ensure an order can never execute against funds a user doesn't actually hold, even mid-flurry of cancels and new orders?",
    "Your nightly reconciliation shows the ledger claims 10.1 BTC but the cold+hot wallets hold 10.0. Where do you look, and how does the design surface this before it's a disaster?",
  ],
};
