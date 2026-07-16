"use client";

import { useRouter } from "next/navigation";

// Client-side so /app stays a static page — picking on the server would make
// the route dynamic just to call Math.random().
export default function RandomProblemButton({ ids }: { ids: string[] }) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => router.push(`/app/${ids[Math.floor(Math.random() * ids.length)]}`)}
      className="shrink-0 rounded-md border border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-sky-500/50 hover:text-sky-400"
    >
      Surprise me
    </button>
  );
}
