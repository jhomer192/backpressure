"use client";

import { useCallback, useRef } from "react";
import Link from "next/link";
import DesignCanvas from "@/components/DesignCanvas";
import InterviewerPanel from "@/components/InterviewerPanel";
import Palette from "@/components/Palette";
import ProblemPanel from "@/components/ProblemPanel";
import type { Graph } from "@/lib/graph";
import type { Problem } from "@/lib/problems";

export default function Workspace({ problem }: { problem: Problem }) {
  // The canvas reports its latest diagram here. We hold it in a ref so canvas
  // edits don't re-render the whole page — the interviewer reads it on demand
  // when the user sends a message or submits for grading.
  const graphRef = useRef<Graph>({ nodes: [], edges: [] });
  const onGraphChange = useCallback((g: Graph) => {
    graphRef.current = g;
  }, []);
  const getGraph = useCallback(() => graphRef.current, []);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-neutral-950 text-neutral-100">
      {/* Left: prompt + palette */}
      <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-neutral-800">
        <div className="flex items-center gap-3 border-b border-neutral-800 px-4 py-3">
          <Link href="/" className="text-sm font-bold tracking-tight">
            Back<span className="text-sky-400">pressure</span>
          </Link>
          <Link
            href="/app"
            className="ml-auto text-xs text-neutral-500 transition-colors hover:text-neutral-300"
          >
            All problems
          </Link>
        </div>
        <ProblemPanel problem={problem} />
        <Palette />
      </aside>

      {/* Center: canvas */}
      <main className="h-full flex-1">
        <DesignCanvas onGraphChange={onGraphChange} />
      </main>

      {/* Right: interviewer */}
      <aside className="hidden w-96 shrink-0 flex-col border-l border-neutral-800 lg:flex">
        <InterviewerPanel problemId={problem.id} getGraph={getGraph} />
      </aside>
    </div>
  );
}
