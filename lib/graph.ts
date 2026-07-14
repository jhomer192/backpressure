// Turns the React Flow node/edge JSON into a compact text description the LLM
// can reason over. In the Lucidchart-style canvas there are no preset types —
// the user names every box themselves — so the node LABELS are the entire
// signal. We send labels verbatim and let the interviewer interpret them.

export type GraphNodeInput = { id: string; label: string };
export type GraphEdgeInput = { source: string; target: string };

export type Graph = {
  nodes: GraphNodeInput[];
  edges: GraphEdgeInput[];
};

export function serializeGraph(graph: Graph): string {
  const { nodes, edges } = graph;

  if (nodes.length === 0) {
    return "The canvas is currently empty — the candidate hasn't drawn anything yet.";
  }

  const labelOf = new Map(nodes.map((n) => [n.id, n.label.trim() || "Untitled"]));

  const componentLines = nodes
    .map((n) => `- ${labelOf.get(n.id)}`)
    .join("\n");

  const connectionLines = edges
    .map((e) => {
      const from = labelOf.get(e.source) ?? "?";
      const to = labelOf.get(e.target) ?? "?";
      return `- ${from} → ${to}`;
    })
    .join("\n");

  const parts = [`Components (${nodes.length}):`, componentLines];
  if (edges.length > 0) {
    parts.push(`\nConnections (${edges.length}):`, connectionLines);
  } else {
    parts.push("\nConnections: none drawn yet.");
  }
  return parts.join("\n");
}
