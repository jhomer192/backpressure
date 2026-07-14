"use client";

import { useState } from "react";
import {
  Handle,
  Position,
  useReactFlow,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { GROUP_COLOR, type PaletteGroup } from "@/lib/palette";

export type ComponentNodeData = {
  ctype: string;
  label: string;
  emoji: string;
  group: PaletteGroup;
  autoEdit?: boolean; // blank blocks drop straight into rename mode
};

export type ComponentNodeType = Node<ComponentNodeData, "component">;

const handleStyle = (color: string) => ({
  background: color,
  width: 9,
  height: 9,
  border: "2px solid #0a0a0a",
});

export default function ComponentNode({
  id,
  data,
  selected,
}: NodeProps<ComponentNodeType>) {
  const { setNodes } = useReactFlow();
  const [editing, setEditing] = useState(Boolean(data.autoEdit));
  const [value, setValue] = useState(data.label);
  const color = GROUP_COLOR[data.group] ?? "#737373";

  const commit = () => {
    setEditing(false);
    const next = value.trim() || data.label;
    setValue(next);
    setNodes((nodes) =>
      nodes.map((n) =>
        n.id === id ? { ...n, data: { ...n.data, label: next } } : n,
      ),
    );
  };

  return (
    <div
      className="min-w-[130px] rounded-lg border bg-neutral-900 shadow-md transition-colors"
      style={{
        borderColor: selected ? color : "#404040",
        boxShadow: selected ? `0 0 0 2px ${color}55` : undefined,
      }}
    >
      <Handle type="target" position={Position.Left} style={handleStyle(color)} />
      <Handle type="target" position={Position.Top} style={handleStyle(color)} />

      <div
        className="h-1 w-full rounded-t-lg"
        style={{ backgroundColor: color }}
      />
      <div
        className="flex items-center gap-2 px-3 py-2"
        onDoubleClick={() => setEditing(true)}
      >
        {data.emoji ? (
          <span className="text-lg leading-none">{data.emoji}</span>
        ) : null}
        {editing ? (
          <input
            autoFocus
            value={value}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setValue(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setValue(data.label);
                setEditing(false);
              }
            }}
            className="w-full bg-transparent text-sm font-medium text-neutral-100 outline-none"
          />
        ) : (
          <span className="text-sm font-medium text-neutral-100">
            {data.label}
          </span>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        style={handleStyle(color)}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        style={handleStyle(color)}
      />
    </div>
  );
}
