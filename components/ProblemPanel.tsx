import type { Problem } from "@/lib/problems";

export default function ProblemPanel({ problem }: { problem: Problem }) {
  return (
    <div className="p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-sky-400">
        Prompt
      </p>
      <h2 className="mt-1 text-base font-semibold text-neutral-100">
        {problem.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-neutral-300">
        {problem.prompt}
      </p>

      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Requirements
      </p>
      <ul className="mt-1.5 space-y-1">
        {problem.requirements.map((r) => (
          <li key={r} className="flex gap-2 text-sm text-neutral-300">
            <span className="text-neutral-600">•</span>
            <span>{r}</span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Scale
      </p>
      <p className="mt-1 text-sm text-neutral-300">{problem.scale}</p>
    </div>
  );
}
