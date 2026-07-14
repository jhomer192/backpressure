"use client";

import { useEffect, useRef, useState } from "react";
import type { Graph } from "@/lib/graph";
import type { Verdict } from "@/lib/verdict";

type Message = { role: "user" | "assistant"; content: string };

const GREETING =
  "I'm your interviewer. Start sketching your design on the canvas, then tell me your approach — I'll push on it. When you're ready, hit \"Submit for grading\".";

export default function InterviewerPanel({
  problemId,
  getGraph,
}: {
  problemId: string;
  getGraph: () => Graph;
}) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [grading, setGrading] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, verdict]);

  const busy = streaming || grading;

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setError(null);
    setInput("");

    const history = [...messages, { role: "user" as const, content: text }];
    setMessages([...history, { role: "assistant", content: "" }]);
    setStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId,
          graph: getGraph(),
          // Drop the local greeting; the model doesn't need it.
          messages: history.filter(
            (m) => !(m.role === "assistant" && m.content === GREETING),
          ),
        }),
      });

      if (!res.ok || !res.body) {
        const msg = await res.json().catch(() => null);
        throw new Error(msg?.error ?? "The interviewer is unavailable.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: acc };
          return next;
        });
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Something went wrong.";
      setError(message);
      // Remove the empty assistant placeholder.
      setMessages((prev) => {
        const next = [...prev];
        if (next[next.length - 1]?.content === "") next.pop();
        return next;
      });
    } finally {
      setStreaming(false);
    }
  }

  async function submitForGrading() {
    if (busy) return;
    setError(null);
    setGrading(true);
    setVerdict(null);
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId,
          graph: getGraph(),
          messages: messages.filter(
            (m) => !(m.role === "assistant" && m.content === GREETING),
          ),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Grading failed.");
      setVerdict(data.verdict as Verdict);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Grading failed.");
    } finally {
      setGrading(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3">
        <div>
          <p className="text-sm font-semibold">Interviewer</p>
          <p className="text-xs text-neutral-500">Chat critique + scored verdict</p>
        </div>
        <button
          onClick={submitForGrading}
          disabled={busy}
          className="rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {grading ? "Grading…" : "Submit for grading"}
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m, i) => (
          <div
            key={i}
            className={m.role === "user" ? "flex justify-end" : "flex justify-start"}
          >
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-sky-600 text-white"
                  : "bg-neutral-800 text-neutral-100"
              }`}
            >
              {m.content || (streaming ? "…" : "")}
            </div>
          </div>
        ))}

        {verdict && <VerdictCard verdict={verdict} />}
        {error && (
          <div className="rounded-lg border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        )}
      </div>

      <div className="border-t border-neutral-800 p-3">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={2}
            placeholder="Explain your design, ask a question…"
            className="min-w-0 flex-1 resize-none rounded-md border border-neutral-700 bg-neutral-800 px-2.5 py-1.5 text-sm text-neutral-100 placeholder:text-neutral-600 focus:border-sky-500 focus:outline-none"
          />
          <button
            onClick={send}
            disabled={busy || !input.trim()}
            className="self-end rounded-md border border-neutral-700 bg-neutral-800 px-3 py-1.5 text-sm text-neutral-200 hover:border-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

function scoreColor(score: number): string {
  if (score >= 75) return "#10b981"; // emerald
  if (score >= 55) return "#f59e0b"; // amber
  return "#ef4444"; // red
}

function VerdictCard({ verdict }: { verdict: Verdict }) {
  return (
    <div className="rounded-xl border border-neutral-700 bg-neutral-900 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
            Verdict
          </p>
          <p
            className={`text-sm font-bold ${
              verdict.wouldPass ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {verdict.wouldPass ? "Would pass ✓" : "Would not pass ✗"}
          </p>
        </div>
        <div className="text-right">
          <span
            className="text-3xl font-bold"
            style={{ color: scoreColor(verdict.overall) }}
          >
            {Math.round(verdict.overall)}
          </span>
          <span className="text-sm text-neutral-500">/100</span>
        </div>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-neutral-300">
        {verdict.summary}
      </p>

      <div className="mt-3 space-y-2">
        {verdict.dimensions.map((d) => (
          <div key={d.key}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-neutral-300">{d.title}</span>
              <span style={{ color: scoreColor(d.score) }}>
                {Math.round(d.score)}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(0, Math.min(100, d.score))}%`,
                  backgroundColor: scoreColor(d.score),
                }}
              />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500">
              {d.comment}
            </p>
          </div>
        ))}
      </div>

      <VerdictList title="Strengths" items={verdict.strengths} accent="text-emerald-400" />
      <VerdictList title="Gaps" items={verdict.gaps} accent="text-red-400" />
      <VerdictList
        title="What a senior would add"
        items={verdict.seniorNextSteps}
        accent="text-sky-400"
      />
    </div>
  );
}

function VerdictList({
  title,
  items,
  accent,
}: {
  title: string;
  items: string[];
  accent: string;
}) {
  if (!items?.length) return null;
  return (
    <div className="mt-3">
      <p className={`text-xs font-semibold uppercase tracking-wide ${accent}`}>
        {title}
      </p>
      <ul className="mt-1 space-y-1">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2 text-xs text-neutral-300">
            <span className="text-neutral-600">•</span>
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
