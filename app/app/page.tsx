"use client";

import Link from "next/link";
import DesignCanvas from "@/components/DesignCanvas";
import Palette from "@/components/Palette";
import ProblemPanel from "@/components/ProblemPanel";
import { PROBLEMS } from "@/lib/problems";

export default function AppPage() {
  const problem = PROBLEMS[0];

  return (
    <div className="flex h-screen w-full overflow-hidden bg-neutral-950 text-neutral-100">
      {/* Left: prompt + palette */}
      <aside className="flex w-80 shrink-0 flex-col overflow-y-auto border-r border-neutral-800">
        <div className="flex items-center gap-2 border-b border-neutral-800 px-4 py-3">
          <Link href="/" className="text-sm font-bold tracking-tight">
            Back<span className="text-sky-400">pressure</span>
          </Link>
        </div>
        <ProblemPanel problem={problem} />
        <Palette />
      </aside>

      {/* Center: canvas */}
      <main className="h-full flex-1">
        <DesignCanvas />
      </main>

      {/* Right: interview panel (wired up in P2) */}
      <aside className="hidden w-96 shrink-0 flex-col border-l border-neutral-800 lg:flex">
        <div className="border-b border-neutral-800 px-4 py-3">
          <p className="text-sm font-semibold">Interviewer</p>
          <p className="text-xs text-neutral-500">
            Chat critique + scored verdict
          </p>
        </div>
        <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-neutral-600">
          The AI interviewer plugs in here next — it&apos;ll read your diagram,
          question your choices, and grade the design.
        </div>
      </aside>
    </div>
  );
}
