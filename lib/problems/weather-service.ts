import type { Problem } from "./types";

export const weatherService: Problem = {
  id: "weather-service",
  title: "Design a weather forecast service",
  blurb:
    "Ingest sensors and model runs the size of the planet, then answer 'what's the weather at my exact spot' in milliseconds.",
  prompt:
    "Design a weather service like Weather.com or a weather API. It ingests two very different things: a firehose of readings from physical sensors (stations, radar, satellites) and enormous gridded forecast datasets produced by numerical weather models that run a few times a day. Users then ask questions like 'what's the current temperature and the 10-day forecast at these coordinates' — for any point on Earth — and expect an answer instantly. Walk me through ingesting both data sources, storing them so you can query by location and time, and serving forecasts to millions of users at low latency.",
  requirements: [
    "Ingest real-time observations from many physical sensors (stations, radar, satellite)",
    "Ingest large gridded model output that arrives in bulk when forecast models finish a run",
    "Answer geospatial + temporal queries: conditions/forecast at a given location over a time range",
    "Serve forecasts to a very large read audience at low latency",
    "The constraint that makes it interesting: two totally different write patterns (a steady sensor trickle vs. periodic massive gridded-dataset drops) feed one read pattern (point-in-space, span-in-time lookups) that must be fast for millions of users — and the same forecast is asked for by huge numbers of nearby people",
  ],
  scale:
    "Tens of thousands to millions of sensors reporting continuously; model runs produce terabyte-scale global grids a few times daily; hundreds of thousands to millions of forecast queries/sec at peak, extremely read-heavy; a given city's forecast is requested by millions of people who are effectively asking the same question",
  referenceArchitecture:
    "The key insight is that this is overwhelmingly a read-serving and caching problem sitting on top of two mismatched ingest pipelines, and that a forecast for a location changes only a few times a day even though it's read constantly. Ingest has two lanes. Observations: a steady stream of sensor readings enters through a scalable gateway onto a durable stream, then into a time-series/geospatial store for current conditions and recent history — high write rate, small records, spatially and temporally indexed. Model output: numerical weather prediction runs finish a few times a day and emit huge gridded datasets (values on a lat/lon/altitude/time grid). This is a bulk batch drop, not a stream — you process/regrid it and, crucially, pre-derive per-location forecasts rather than querying the raw multi-terabyte grid on the fly. The serving trick is precomputation + tiling + caching: because forecasts update only a few times daily and neighbors ask the same question, you precompute forecasts onto a spatial tiling/grid (e.g. geohash or fixed cells), store the answer keyed by cell+time, and serve reads from a cache/CDN with very high hit rates. A query maps coordinates to the nearest cell/tile and returns a cached, already-computed forecast — durable storage is rarely touched on the hot path. Radar/precipitation map layers are served as pre-rendered map tiles through a CDN, same as any tiled imagery. Capacity: reads dominate by orders of magnitude and are highly cacheable because the answer is quantized in space (cells) and time (updates a few times a day), so a huge audience collapses onto a small set of cached forecasts — this is the whole game. Invalidation is easy and event-driven: when a new model run lands, you refresh the affected tiles. Equally valid variations: geohash vs. H3 vs. fixed lat/lon tiling; precompute-all-cells vs. compute-on-first-miss-then-cache; time-series DB vs. object store for the grid archive; CDN edge caching vs. a regional cache tier for point forecasts.",
  rubric: [
    {
      key: "dual-ingest",
      title: "Two mismatched ingest pipelines",
      weight: 25,
      criteria:
        "The candidate distinguishes the steady small-record sensor stream from the periodic bulk gridded model drop and handles each appropriately — streaming ingest for observations, batch processing for the large periodic dataset — rather than forcing both through one pipeline. A great answer notes the model output is a huge batch that arrives a few times a day, not a continuous stream, and shapes storage to match.",
    },
    {
      key: "geospatial-temporal-query",
      title: "Geospatial + temporal data model",
      weight: 25,
      criteria:
        "Data is organized so a point-in-space, span-in-time query is efficient — spatial indexing/tiling (cells, geohash, or grid) plus time indexing — and the candidate avoids scanning raw multi-terabyte grids per query. Strong answers quantize location into cells so nearby coordinates resolve to a shared precomputed answer, and reason about resolution vs. storage/precision tradeoffs.",
    },
    {
      key: "read-serving-cache",
      title: "Read serving, precomputation & caching",
      weight: 35,
      criteria:
        "The candidate recognizes this is dominated by a huge, highly-cacheable read load and exploits it: forecasts change only a few times a day and neighbors ask the same question, so answers are precomputed and served from cache/CDN with high hit rates, and durable storage is off the hot path — by any mechanism. A great answer quantifies why the audience collapses onto a small set of cached forecasts and how a new model run triggers targeted invalidation.",
    },
    {
      key: "scale-refresh",
      title: "Scale, freshness & update propagation",
      weight: 15,
      criteria:
        "Capacity thinking matches the extreme read:write skew, and the candidate handles the freshness/refresh cycle: when a new model run or fresh observations land, affected forecasts/tiles are refreshed and stale ones invalidated without a global cache flush. The candidate reasons about how stale a served forecast may be and bounds it against the update cadence.",
    },
  ],
  seniorAdditions: [
    "Pre-rendering radar/precipitation as map tiles served straight from a CDN, decoupled from the point-forecast path",
    "Event-driven, scoped cache invalidation on each model run so only the tiles a new run changed are refreshed, not the whole cache",
    "Nowcasting by blending live observations with the last model run so 'current conditions' stays fresh between model cycles",
    "Tiered spatial resolution — fine cells over populated areas, coarse over oceans — to bound precompute and storage cost",
    "Graceful handling of a delayed or failed model run: continue serving the previous run's forecast with clear staleness rather than gaps",
  ],
  followUps: [
    "A city's forecast is requested by ten million people in an hour. How many times do you actually compute or fetch that forecast?",
    "A model run finishes and drops a terabyte of new grid data. Walk me through what has to happen before a user sees the updated forecast.",
    "Two users a mile apart ask for their forecast. Do they hit the same cached answer or two different ones — and how did you decide?",
    "The 6am model run is late or fails. What do your users see, and what did you build to handle that?",
    "Why not just query the raw model grid on each request? What specifically makes that a bad idea at this scale?",
  ],
};
