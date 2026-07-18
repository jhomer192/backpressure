# Problem roster

108 popular system design interview problems, each testing a distinct muscle.
Authored as one file per problem in `lib/problems/`, following `_template.ts` — rubric
criteria describe **properties**, not components, so a valid alternative design scores
full marks.

## Shipped (4)
- `url-shortener` — read-heavy redirects, collision-safe codes, cache carries the load
- `rate-limiter` — algorithm choice + distributed counter state
- `news-feed` — fan-out on write vs on read; the celebrity write storm
- `chat` — stateful connections, offline delivery, ordering (1:1 messaging)

## Social & messaging
- `slack` — workspaces, channels, threads, presence, message search (not 1:1 delivery)
- `notification-service` — multi-channel fanout, preferences, dedup, retries
- `typeahead-suggestions` — sub-100ms autocomplete, top-k, trending freshness
- `comment-system` — nested threads, deep-tree pagination, viral write bursts
- `instagram` — photo upload/storage/transcode + CDN delivery + feed (media focus)
- `twitter-search` — near-real-time tweet indexing, trending, inverted index
- `dating-app` — geospatial discovery, mutual-like matching, swipe throughput

## Media & storage
- `youtube` — upload → transcode → store → CDN + adaptive bitrate; view counts
- `dropbox` — chunking, dedup, cross-device sync, conflict handling, delta sync
- `live-streaming` — low-latency ingest → distribute to millions; latency vs scale
- `pastebin` — large-blob storage, expiry/TTL, size limits (not just key-gen)
- `object-storage` — durable blobs (11 9s), erasure coding, multipart, consistency
- `cdn` — edge caching, cache hierarchy, invalidation, geo-routing

## Commerce & streams
- `image-processing-pipeline` — async transcode/thumbnail workers, idempotency, backpressure
- `payment-system` — idempotent charges, double-entry ledger, exactly-once, reconciliation
- `ticketmaster` — limited inventory under extreme concurrency, seat holds, no double-book
- `hotel-booking` — date-range availability, no overbooking, consistency
- `ecommerce-catalog` — product search, faceted filtering, inventory, cart
- `ad-click-aggregator` — stream aggregation, windows, exactly-once, late events
- `flash-sale` — extreme contention on tiny inventory, oversell prevention, bots
- `digital-wallet` — balances, transfers, double-entry, concurrency on one balance

## Location
- `ride-sharing` — real-time driver location, geospatial matching, trip lifecycle
- `food-delivery` — three-sided, order lifecycle, courier dispatch, ETA
- `proximity-service` — nearby businesses within radius, geospatial index, ranking
- `maps-routing` — continental shortest-path, precomputation, live traffic, ETA
- `location-sharing` — continuous updates, fanout to friends, battery/bandwidth

## Infrastructure
- `distributed-cache` — consistent hashing, eviction, replication, hot keys
- `message-queue` — durable log, partitioning, consumer offsets, delivery semantics
- `key-value-store` — partitioning, quorum, vector clocks, gossip, CAP tradeoffs
- `distributed-lock` — leases/TTL, fencing tokens, clock-skew/GC-pause pitfalls
- `task-scheduler` — schedule + execute at scale, exactly-once, retries, worker failure
- `metrics-monitoring` — high-cardinality time-series, rollups, querying, alerting
- `distributed-counter` — massive write scale, approximate vs exact, sharded counters
- `config-service` — dynamic config push to fleet, low-latency reads, targeting

## Realtime & collaboration
- `collaborative-editor` — concurrent edits, OT/CRDT, real-time sync, presence
- `collaborative-whiteboard` — realtime multi-user canvas, shape conflicts, presence
- `llm-inference-service` — token streaming, GPU batching, quotas, KV-cache (OpenAI playground)
- `online-judge` — run untrusted code safely at scale, sandboxing, resource limits
- `video-conferencing` — real-time A/V for N, SFU vs MCU vs mesh, jitter, recording

## Classics
- `web-crawler` — URL frontier, politeness, dedup, freshness, distributed
- `leaderboard` — real-time ranking, top-k + a player's rank/percentile, windows
- `calendar-scheduling` — availability, conflict-free booking, timezones, recurrence
- `email-service` — send/receive, mailbox storage, full-text search, spam, threading
- `stock-exchange` — matching engine, price-time priority, ultra-low latency, order book
- `recommendation-system` — candidate gen + ranking, offline train / online serve, cold start
- `search-engine` — inverted index, ranking, low-latency query serving (indexing focus)

---

# Expansion set (50 → 100)

## Social & content
- `reddit` — communities, vote-ranked feeds, nested comment trees at scale
- `tiktok` — algorithmic "for you" feed (retrieve→rank funnel) + short-video delivery
- `spotify` — adaptive-bitrate audio, playlists, offline/DRM, recommendations
- `twitch-chat` — massive per-channel chat fanout for millions of viewers, moderation
- `quora` — Q&A with reputation/anti-gaming, answer ranking, topic feeds, search
- `whatsapp-e2e` — end-to-end encryption, prekey handshake, multi-device, server can't read
- `stories-ephemeral` — 24h TTL with read-time expiry, celebrity fanout, view lists

## Commerce & fintech
- `auction-system` — real-time bids, ordering/consistency, snipe handling at close
- `crypto-exchange` — matching engine + custody wallets + on/off-chain settlement finality
- `fraud-detection` — real-time scoring, low-latency features, rules + ML, false-positive cost
- `subscription-billing` — proration, plan changes, dunning/retries, idempotent invoicing
- `inventory-management` — multi-warehouse stock, holds, oversell prevention, reconciliation
- `shipping-tracking` — package event lifecycle, carrier integration, ETA, status fanout
- `gift-card-system` — issue/redeem ledger, idempotent redemption, double-spend prevention

## Platform & infrastructure
- `api-gateway` — routing, auth, per-client rate limiting, aggregation, backend resiliency
- `service-discovery` — registry, health/flapping, load-aware resolution, membership propagation
- `distributed-tracing` — span collection, sampling under volume, trace assembly, query
- `log-aggregation` — high-volume ingest, indexing, full-text search, retention/tiering
- `feature-flags` — targeting, gradual rollout, microsecond serving-path eval, stable buckets
- `ab-testing` — stable assignment, exposure logging, metric aggregation, significance/guardrails
- `webhook-delivery` — at-least-once to customer endpoints, retries/backoff, ordering, signing
- `pub-sub-system` — topic fanout, subscriptions, delivery semantics, slow-consumer isolation
- `id-generator` — distributed unique IDs, rough time order, no coordination bottleneck, skew
- `consensus-service` — leader election, locks, watches, linearizable reads, partition safety
- `secrets-manager` — encrypted storage, rotation, fine-grained access control, audit

## Data & ML
- `data-warehouse` — columnar OLAP, partitioning, storage/compute separation, query engine
- `etl-pipeline` — batch + stream DAGs, scheduling, backfills, idempotent reprocessing
- `change-data-capture` — capture row changes, ordered exactly-once-ish delivery, schema evolution
- `vector-search` — ANN over embeddings, index build, recall/latency tradeoff, updates
- `content-moderation` — UGC classify + human-in-loop queues, appeals, latency vs accuracy
- `spam-filter` — classification, rules + model, fast feedback loop, adversarial adaptation
- `translation-service` — real-time translation, model serving, batching, phrase caching
- `image-search` — reverse/visual search, embedding extraction, ANN, near-dup dedup

## Security & identity
- `captcha-service` — challenge gen + verification, bot resistance, accessibility, abuse tracking
- `otp-service` — code gen, multi-channel delivery, verification, brute-force/replay resistance
- `password-manager` — zero-knowledge vault, client-side crypto, sync, secure sharing
- `dns-service` — authoritative + recursive, caching/TTLs, geo routing, flood resilience
- `safe-browsing` — low-latency URL reputation, probabilistic prefilter, list freshness, privacy
- `e-signature` — signing workflow, tamper-evident audit trail, multi-party order, identity

## Realtime, media & location
- `cloud-gaming` — cloud render + video stream + input, closed latency loop, GPU sessions
- `screen-sharing` — realtime screen capture stream, presence, quality adaptation
- `fleet-management` — vehicle telemetry ingest, live tracking, geofencing, dispatch, alerting
- `flight-booking` — search over external inventory, seat holds, fare rules, no double-book
- `weather-service` — sensor + model ingest, geospatial/temporal query, low-latency serving
- `matchmaking` — skill/latency-based matching, queues, wait-time vs match-quality tradeoff
- `multiplayer-game-server` — authoritative state, tick loop, input reconciliation, cheat resistance

## Utility
- `url-unfurl` — link previews, remote fetch, metadata extraction, SSRF defense, caching
- `qr-code-service` — generation + scan analytics, dynamic (editable) codes, redirect + ingest
- `backup-system` — incremental/dedup backups, scheduling, encryption, point-in-time restore
- `job-board` — posting + search/matching, saved-query alerts, ranking, spam/quality filtering

## AI/ML platform
The ML-systems questions increasingly asked at AI labs (Anthropic/OpenAI-style loops).
These build on `llm-inference-service` (serving), `vector-search` (ANN index), and
`recommendation-system` (offline/online split) as components rather than re-deriving them.
- `rag-pipeline` — retrieval-augmented Q&A: chunk/embed/retrieve/rerank, grounding + citations, refusal, freshness, eval
- `ml-training-platform` — GPU-cluster scheduler: gang scheduling, checkpoint-vs-wasted-work, data-loader starvation, fair-share preemption
- `feature-store` — offline/online parity (training-serving skew), point-in-time correctness, low-latency online reads
- `model-eval-platform` — eval suites + LLM-as-judge reliability, reproducibility/provenance, regression-vs-noise gating
- `training-data-pipeline` — web-scale curation: near-dup dedup, quality filtering, eval decontamination, tokenize/shard
- `annotation-platform` — human labeling/RLHF: rater quality (agreement, gold sets), consensus/adjudication, routing
- `api-usage-metering` — per-token metering: idempotent/lossless events, spend-cap freshness vs accurate billing, reconciliation
- `agent-orchestration` — LLM agent runner: durable resumable multi-step loop, idempotent sandboxed tools, loop/cost caps
