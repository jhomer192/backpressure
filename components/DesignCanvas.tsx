"use client";

import { useCallback, useEffect } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  MarkerType,
  type Node,
  type Edge,
  type OnConnect,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import ComponentNode, { type ComponentNodeData } from "./ComponentNode";
import type { Graph } from "@/lib/graph";

const nodeTypes: NodeTypes = { component: ComponentNode };

const DND_MIME = "application/backpressure-component";

let idCounter = 1;
const nextId = () => `n${idCounter++}`;

type FlowProps = { onGraphChange?: (graph: Graph) => void };

function Flow({ onGraphChange }: FlowProps) {
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const { screenToFlowPosition } = useReactFlow();

  // Report the current diagram (node labels + connections) up to the page so
  // the interviewer panel can send it to the LLM. Labels are the whole signal
  // in the Lucidchart-style canvas, so that's all we surface.
  useEffect(() => {
    if (!onGraphChange) return;
    onGraphChange({
      nodes: nodes.map((n) => ({
        id: n.id,
        label: String((n.data as ComponentNodeData)?.label ?? ""),
      })),
      edges: edges.map((e) => ({ source: e.source, target: e.target })),
    });
  }, [nodes, edges, onGraphChange]);

  const onConnect: OnConnect = useCallback(
    (connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...connection,
            markerEnd: { type: MarkerType.ArrowClosed },
            style: { strokeWidth: 1.5 },
          },
          eds,
        ),
      ),
    [setEdges],
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const raw = e.dataTransfer.getData(DND_MIME);
      if (!raw) return;
      // The drag payload carries the full component definition, so both the
      // fixed palette and user-created custom blocks drop the same way.
      let data: ComponentNodeData;
      try {
        data = JSON.parse(raw) as ComponentNodeData;
      } catch {
        return;
      }

      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      // Build the node outside the state updater — keeping the updater pure
      // avoids React Strict Mode's double-invoke creating a duplicate node.
      const newNode: Node = { id: nextId(), type: "component", position, data };
      setNodes((nds) => nds.concat(newNode));
    },
    [screenToFlowPosition, setNodes],
  );

  return (
    <div className="h-full w-full" onDrop={onDrop} onDragOver={onDragOver}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        colorMode="dark"
        fitView
        defaultEdgeOptions={{ markerEnd: { type: MarkerType.ArrowClosed } }}
      >
        <Background gap={20} />
        <Controls />
        <MiniMap pannable zoomable />
      </ReactFlow>
    </div>
  );
}

export const DND_COMPONENT_MIME = DND_MIME;

export default function DesignCanvas({ onGraphChange }: FlowProps) {
  return (
    <ReactFlowProvider>
      <Flow onGraphChange={onGraphChange} />
    </ReactFlowProvider>
  );
}
