import type { Problem } from "./types";

export const ecommerceCatalog: Problem = {
  id: "ecommerce-catalog",
  title: "Design an e-commerce product catalog",
  blurb:
    "Serve search, browse, and faceted filtering over hundreds of millions of products fast — while price and stock stay fresh enough to trust.",
  prompt:
    "Design the product catalog for a large e-commerce site. Shoppers search by keyword, browse categories, and narrow results with facets — brand, price range, size, rating, 'in stock only.' Each product shows a price and whether it's available. The system is overwhelmingly read-heavy and has to stay fast during traffic spikes like a big sale. Two things that seem simple are actually in tension: the catalog is huge and searched constantly, but price and inventory change independently and shoppers get angry when the site shows something as in-stock and cheap that turns out to be neither. Also handle the cart.",
  requirements: [
    "Full-text search and category browse over a very large product set",
    "Faceted filtering (brand, price, attributes, availability) with fast response",
    "Show reasonably fresh price and in-stock status on listings and product pages",
    "Stay responsive under large read spikes (sales, promotions)",
    "Support a shopping cart, reconciling real price/stock at checkout",
  ],
  scale:
    "Hundreds of millions of products (SKUs), read:write skew of thousands:1 on the catalog, traffic that can spike many-x during a sale, price/inventory updated far more often than product descriptions",
  referenceArchitecture:
    "Split the read model from the systems of record. Product attributes, price, and inventory each live in their own authoritative store (they change at very different rates and are owned by different teams), and a denormalized read model is built for serving: a search index (inverted index for full-text + facets, e.g. Elasticsearch/Solr-style) holds the searchable, filterable projection of each product, and product-detail pages are served from that plus a read-optimized cache. Search and faceted filtering are the headline: an inverted index answers keyword queries and computes facet counts, sharded across the hundreds-of-millions corpus and replicated for read throughput; browse is just a filtered/sorted query against the same index. The interesting tension is freshness: price and inventory change constantly and can't be re-indexed synchronously on every change at this scale, so updates flow asynchronously (CDC / event stream from the price and inventory services into the index and caches), meaning listings are eventually consistent — a product may briefly show a stale price or 'in stock.' That's acceptable *on display* precisely because the cart/checkout path re-reads the authoritative price and inventory and reconciles there: the shopper is only truly committed at checkout, where an atomic stock decrement and a price re-check catch anything stale. Read spikes are absorbed by heavy caching (CDN/edge for anonymous browse, in-memory cache for hot products and popular queries) plus horizontally scaled, replicated read tiers, so a sale doesn't hammer the source-of-record stores. The cart is a separate, write-ish, per-user store (session or durable) that holds intent, not a reservation — stock isn't held until checkout. Capacity: the corpus is large but shardable; the real scaling axis is query latency and cache hit ratio under spike, not write throughput on the catalog. Equally valid alternatives: a search engine vs a materialized denormalized document store for browse; synchronous-ish vs fully async (CDC) index updates depending on freshness needs; and reserving stock in the cart vs reconciling only at checkout.",
  rubric: [
    {
      key: "search-faceting",
      title: "Search & faceted filtering",
      weight: 30,
      criteria:
        "Keyword search and multi-facet filtering over hundreds of millions of products is served by a purpose-built read structure (an inverted index or equivalent, sharded/replicated), not by scanning or ad-hoc queries against the primary store, and facet counts are computed as part of that path. A great answer reasons about sharding the corpus, computing facets efficiently, and keeping query latency low as filters combine.",
    },
    {
      key: "read-serving",
      title: "Read-heavy serving & spike absorption",
      weight: 25,
      criteria:
        "The design serves browse/detail from denormalized, read-optimized, cacheable views and scales reads independently of the systems of record, so a large sale spike is absorbed by caching (edge + in-memory for hot items/queries) and replicated read tiers rather than melting the primary stores. A great answer separates the anonymous-cacheable path from the personalized path and reasons about hit ratio at the stated read skew.",
    },
    {
      key: "price-inventory-freshness",
      title: "Price & inventory freshness",
      weight: 25,
      criteria:
        "The candidate confronts the tension that price/inventory change independently and can't be synchronously fresh everywhere at this scale: display data is kept acceptably fresh via async propagation and is explicitly treated as eventually consistent, while the authoritative values are re-checked at commit time so a shopper is never actually charged or sold on stale data. A great answer names where staleness is tolerable (display) versus where it must not be (checkout) and how the propagation lag is bounded.",
    },
    {
      key: "cart-checkout",
      title: "Cart & write path",
      weight: 20,
      criteria:
        "The cart is modeled as durable/session-held intent rather than a stock reservation, and the real price and availability are reconciled at checkout — an atomic stock decrement and price re-read — so display staleness never becomes an incorrect sale. A great answer is explicit that adding to cart doesn't hold inventory, recognizes the checkout decrement as the one strongly-consistent write in an otherwise eventually-consistent system (the point where display consistency must become commit consistency), and handles the checkout-time 'price changed / now out of stock' case gracefully.",
    },
  ],
  seniorAdditions: [
    "Relevance and ranking as a real subsystem (signals, personalization, learned ranking) rather than just lexical match, and how ranking interacts with caching",
    "Bounding index/cache staleness with an SLA and monitoring propagation lag, so 'eventually consistent' has an actual number",
    "Handling the long tail vs hot head differently (cache the head hard; the tail hits the index) and query-result caching for popular searches",
    "Cache invalidation strategy for price drops and stock-outs during a flash sale, including cache stampede protection on a hot product",
    "Schema/attribute variability across categories (a TV vs a shirt have different facets) and how the index models sparse, heterogeneous attributes",
  ],
  followUps: [
    "A product shows as $20 and in stock, but by the time the shopper checks out it's $25 and sold out. Walk me through where in your design each of those is caught.",
    "A flash sale sends 20x normal traffic at one popular product. What in your design keeps the primary datastore from falling over?",
    "How does adding a second facet filter (brand AND size AND in-stock) stay fast when each product has dozens of attributes?",
    "Price and inventory update thousands of times a second. How does that reach the search index, and how stale can a listing get before it's a real problem?",
    "Does putting an item in your cart hold the stock? Justify your answer and explain what the shopper experiences when the answer bites them.",
  ],
};
