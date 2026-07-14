"use client";

import { useState } from "react";
import type { ComponentNodeData } from "./ComponentNode";
import { DND_COMPONENT_MIME } from "./DesignCanvas";

type Block = { id: string; label: string };

// A draggable chip. The whole node definition rides in the drag payload, so
// every block — blank or named — drops onto the canvas the same way.
function Chip({
  data,
  className = "",
}: {
  data: ComponentNodeData;
  className?: string;
}) {
  const onDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData(DND_COMPONENT_MIME, JSON.stringify(data));
    e.dataTransfer.effectAllowed = "move";
  };
  return (
    <div
      draggable
      onDragStart={onDragStart}
      className={`flex cursor-grab items-center gap-1.5 rounded-md border px-2 py-1 text-xs active:cursor-grabbing ${className}`}
    >
      {data.emoji ? <span className="leading-none">{data.emoji}</span> : null}
      <span>{data.label}</span>
    </div>
  );
}

export default function Palette() {
  const [name, setName] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([]);

  const add = () => {
    const label = name.trim();
    if (!label) return;
    setBlocks((b) => [...b, { id: crypto.randomUUID(), label }]);
    setName("");
  };

  return (
    <div className="border-t border-neutral-800 p-3">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Components
      </p>
      <p className="mb-3 text-xs text-neutral-500">
        Blank canvas — name every piece of your system yourself, like a
        whiteboard. Double-click a node to rename it.
      </p>

      {/* Drop a blank node and name it on the spot */}
      <Chip
        data={{
          ctype: "blank",
          label: "Untitled",
          emoji: "",
          group: "custom",
          autoEdit: true,
        }}
        className="mb-4 justify-center border-dashed border-sky-500/60 bg-sky-500/10 py-1.5 text-sky-300 hover:bg-sky-500/20"
      />

      {/* Reusable named blocks */}
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-400">
        Reusable blocks
      </p>
      <p className="mb-2 text-xs text-neutral-600">
        Make a block once, drag it in as many times as you need.
      </p>
      {blocks.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {blocks.map((b) => (
            <Chip
              key={b.id}
              data={{
                ctype: `block:${b.id}`,
                label: b.label,
                emoji: "",
                group: "custom",
              }}
              className="border-neutral-700 bg-neutral-800 text-neutral-200 hover:border-sky-500"
            />
          ))}
        </div>
      )}
      <div className="flex gap-1.5">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") add();
          }}
          placeholder="e.g. Cache, Rate limiter, DB…"
          className="min-w-0 flex-1 rounded-md border border-neutral-700 bg-neutral-800 px-2 py-1 text-xs text-neutral-100 placeholder:text-neutral-600 focus:border-sky-500 focus:outline-none"
        />
        <button
          onClick={add}
          className="rounded-md border border-neutral-700 bg-neutral-800 px-2 py-1 text-xs text-neutral-200 hover:border-sky-500"
        >
          + Add
        </button>
      </div>
    </div>
  );
}
