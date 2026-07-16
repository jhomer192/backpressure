# Problem roster

Target: ~50 popular system design interview problems, each testing a distinct muscle.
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
