import Link from "next/link";
import { PROBLEMS } from "@/lib/problems";

const STEPS = [
  {
    title: "Draw it",
    body: "A blank canvas, like a real whiteboard. No drag-and-drop cheat sheet of components — you name every box yourself, because that's what the interviewer is actually judging.",
  },
  {
    title: "Defend it",
    body: "The interviewer reads your diagram and pushes on the weakest part of it. One question at a time, by component name. It won't hand you the answer.",
  },
  {
    title: "Find out",
    body: "Submit and get a scored verdict against an authored rubric: per-dimension scores, the gaps, and the blunt one — would this pass?",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="text-sm font-bold tracking-tight">
          Back<span className="text-sky-400">pressure</span>
        </span>
        <nav className="flex items-center gap-5 text-sm">
          <a
            href="https://github.com/jhomer192/backpressure"
            className="text-neutral-400 transition-colors hover:text-neutral-100"
          >
            GitHub
          </a>
          <Link
            href="/app"
            className="rounded-md bg-sky-500 px-3.5 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400"
          >
            Start a mock
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-3xl px-6 pt-16 pb-20 text-center sm:pt-24">
        <p className="mb-5 inline-block rounded-full border border-neutral-800 px-3 py-1 text-xs text-neutral-400">
          System design interview practice · bring your own Claude
        </p>
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Find out you&apos;d fail{" "}
          <span className="text-sky-400">before the real interview does</span>
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-pretty text-neutral-400">
          Draw your architecture, get grilled on it by an interviewer that actually
          read your diagram, and get a scored verdict against a real senior bar.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/app"
            className="rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400"
          >
            Start a mock interview
          </Link>
          <a
            href="https://github.com/jhomer192/backpressure"
            className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-300 transition-colors hover:border-neutral-500 hover:text-neutral-100"
          >
            Clone it on GitHub
          </a>
        </div>
        <p className="mt-4 text-xs text-neutral-600">
          Free and open source · runs on your own Claude, no key required
        </p>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-5xl px-6 py-16">
        <div className="grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title}>
              <span className="flex size-7 items-center justify-center rounded-full border border-sky-500/40 text-xs font-medium text-sky-400">
                {i + 1}
              </span>
              <h2 className="mt-3 text-base font-semibold">{step.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-neutral-400">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Why it's not just ChatGPT */}
      <section className="mx-auto max-w-3xl px-6 py-16">
        <div className="rounded-xl border border-neutral-800 bg-neutral-900/40 p-6 sm:p-8">
          <h2 className="text-lg font-semibold">
            &ldquo;Why not just ask ChatGPT to interview me?&rdquo;
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            Because it grades you against nothing. It will tell you a load balancer and
            a cache is a great answer. Every problem here ships with an authored rubric
            — weighted dimensions, a reference architecture, what a senior would add on
            top of a passing answer, and the follow-ups a real interviewer asks when
            they smell hand-waving. The score means something because someone decided
            what it should mean.
          </p>
        </div>
      </section>

      {/* Problems */}
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h2 className="text-lg font-semibold">The problem set</h2>
        <p className="mt-1.5 text-sm text-neutral-400">
          {PROBLEMS.length} problems and counting — each one tests a different muscle,
          not variations on &ldquo;cache it and shard it.&rdquo;
        </p>
        <ul className="mt-6 divide-y divide-neutral-800 border-y border-neutral-800">
          {PROBLEMS.map((problem) => (
            <li key={problem.id}>
              <Link
                href={`/app/${problem.id}`}
                className="group flex items-baseline gap-4 py-3.5 transition-colors hover:bg-neutral-900/50"
              >
                <span className="text-sm font-medium text-neutral-200 group-hover:text-sky-400">
                  {problem.title}
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">
                  {problem.blurb}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className="mx-auto max-w-5xl px-6 py-12 text-center">
        <Link
          href="/app"
          className="rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400"
        >
          Start a mock interview
        </Link>
        <p className="mt-8 text-xs text-neutral-700">
          Backpressure · made for the love of the game
        </p>
      </footer>
    </div>
  );
}
