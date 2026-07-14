// The component palette users drag onto the canvas. Kept deliberately small and
// generic — these are the building blocks every system-design answer reaches for.

export type PaletteGroup =
  | "client"
  | "network"
  | "compute"
  | "data"
  | "async"
  | "custom";

export type ComponentType = {
  id: string;
  label: string;
  emoji: string;
  group: PaletteGroup;
  hint: string;
};

export const GROUP_COLOR: Record<PaletteGroup, string> = {
  client: "#64748b", // slate
  network: "#0ea5e9", // sky
  compute: "#8b5cf6", // violet
  data: "#10b981", // emerald
  async: "#f59e0b", // amber
  custom: "#38bdf8", // sky — user-authored blocks (the default in the Lucidchart-style palette)
};

export const GROUP_LABEL: Record<PaletteGroup, string> = {
  client: "Client",
  network: "Network",
  compute: "Compute",
  data: "Data",
  async: "Async",
  custom: "Your blocks",
};

export const GROUP_ORDER: PaletteGroup[] = [
  "client",
  "network",
  "compute",
  "data",
  "async",
];

export const PALETTE: ComponentType[] = [
  { id: "client", label: "Client", emoji: "💻", group: "client", hint: "Browser / mobile app" },
  { id: "cdn", label: "CDN", emoji: "🌐", group: "network", hint: "Edge cache for static assets" },
  { id: "lb", label: "Load Balancer", emoji: "⚖️", group: "network", hint: "Distributes traffic" },
  { id: "gateway", label: "API Gateway", emoji: "🚪", group: "network", hint: "Auth, routing, rate limits" },
  { id: "api", label: "API Server", emoji: "🧩", group: "compute", hint: "Stateless app server" },
  { id: "worker", label: "Worker", emoji: "⚙️", group: "compute", hint: "Async job processor" },
  { id: "cache", label: "Cache", emoji: "⚡", group: "data", hint: "Redis / Memcached" },
  { id: "sql", label: "SQL DB", emoji: "🗄️", group: "data", hint: "Relational, ACID" },
  { id: "nosql", label: "NoSQL", emoji: "📚", group: "data", hint: "Key-value / document" },
  { id: "blob", label: "Object Store", emoji: "🪣", group: "data", hint: "S3 / blob storage" },
  { id: "search", label: "Search Index", emoji: "🔎", group: "data", hint: "Elasticsearch" },
  { id: "queue", label: "Message Queue", emoji: "📨", group: "async", hint: "Kafka / SQS" },
];

export const getComponent = (id: string) => PALETTE.find((c) => c.id === id);
