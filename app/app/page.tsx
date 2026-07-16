import Link from "next/link";
import RandomProblemButton from "@/components/RandomProblemButton";
import { PROBLEMS } from "@/lib/problems";

export const metadata = { title: "Problems — Backpressure" };

export default function ProblemIndexPage() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="border-b border-neutral-800 px-6 py-4">
        <Link href="/" className="text-sm font-bold tracking-tight">
          Back<span className="text-sky-400">pressure</span>
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Pick a problem</h1>
            <p className="mt-2 text-sm text-neutral-400">
              Draw the architecture, defend it against the interviewer, then submit for a
              scored verdict. Ordered easiest to hardest.
            </p>
          </div>
          <RandomProblemButton ids={PROBLEMS.map((p) => p.id)} />
        </div>
        <p className="mt-3 text-xs text-neutral-600">
          In a real interview you don&apos;t get to choose — hit &ldquo;Surprise me&rdquo;
          for a random one.
        </p>

        <ul className="mt-8 space-y-3">
          {PROBLEMS.map((problem, i) => (
            <li key={problem.id}>
              <Link
                href={`/app/${problem.id}`}
                className="group flex items-start gap-4 rounded-lg border border-neutral-800 bg-neutral-900/40 p-4 transition-colors hover:border-sky-500/50 hover:bg-neutral-900"
              >
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-neutral-700 text-xs font-medium text-neutral-400 group-hover:border-sky-500/50 group-hover:text-sky-400">
                  {i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-neutral-100">
                    {problem.title}
                  </span>
                  <span className="mt-1 block text-sm text-neutral-400">
                    {problem.blurb}
                  </span>
                  <span className="mt-2 block text-xs text-neutral-600">
                    {problem.scale}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
