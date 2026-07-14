import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-neutral-950 px-6 text-center text-neutral-100">
      <p className="mb-4 rounded-full border border-neutral-800 px-3 py-1 text-xs text-neutral-400">
        System design interview practice
      </p>
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
        Back<span className="text-sky-400">pressure</span>
      </h1>
      <p className="mt-4 max-w-xl text-lg text-neutral-400">
        Draw your architecture, get grilled by an AI interviewer, and find out if
        you&apos;d pass — before a real one tells you.
      </p>
      <Link
        href="/app"
        className="mt-8 rounded-lg bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400"
      >
        Open the canvas
      </Link>
      <p className="mt-3 text-xs text-neutral-600">
        MVP — paywall &amp; accounts land in a later phase.
      </p>
    </main>
  );
}
