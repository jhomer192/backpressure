import Link from "next/link";
import { PRICE_AMOUNT, PRICE_PERIOD, PLAN_INCLUDES } from "@/lib/pricing";

export const metadata = { title: "Pricing — Backpressure" };

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <Link href="/" className="text-sm font-bold tracking-tight">
          Back<span className="text-sky-400">pressure</span>
        </Link>
      </header>

      <main className="mx-auto max-w-lg px-6 py-16">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight">One plan</h1>
          <p className="mt-3 text-sm text-neutral-400">
            A human mock interviewer costs $200–300 an hour and books out a week in
            advance. This is unlimited, at 2am, on the problems you keep dodging.
          </p>
        </div>

        <div className="mt-10 rounded-xl border border-neutral-800 bg-neutral-900/40 p-6 sm:p-8">
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-bold tracking-tight">{PRICE_AMOUNT}</span>
            <span className="text-sm text-neutral-500">/ {PRICE_PERIOD}</span>
          </div>
          <p className="mt-2 text-sm text-neutral-400">Cancel anytime.</p>

          <ul className="mt-6 space-y-3">
            {PLAN_INCLUDES.map((item) => (
              <li key={item} className="flex gap-3 text-sm text-neutral-300">
                <span aria-hidden className="mt-0.5 shrink-0 text-sky-400">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <Link
            href="/app"
            className="mt-8 block rounded-lg bg-sky-500 px-5 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-sky-400"
          >
            Start a mock interview
          </Link>
          <p className="mt-3 text-center text-xs text-neutral-600">
            Free while in development — checkout isn&apos;t live yet.
          </p>
        </div>

        <p className="mt-8 text-center text-xs text-neutral-600">
          Questions? <span className="text-neutral-500">jhomer191@gmail.com</span>
        </p>
      </main>
    </div>
  );
}
