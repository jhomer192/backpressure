import { getProvider, llmConfigured, notConfiguredMessage, MODELS } from "@/lib/llm";
import { serializeGraph, type Graph } from "@/lib/graph";
import { buildInterviewerSystem } from "@/lib/prompts";
import { getProblem } from "@/lib/problems";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant"; content: string };
type ChatBody = {
  problemId: string;
  graph: Graph;
  messages: ChatMessage[];
};

export async function POST(req: Request) {
  if (!llmConfigured()) {
    return Response.json({ error: notConfiguredMessage() }, { status: 503 });
  }

  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  const problem = getProblem(body.problemId);
  if (!problem) {
    return Response.json({ error: "Unknown problem." }, { status: 400 });
  }
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json({ error: "No messages." }, { status: 400 });
  }

  // Inject the live diagram into the latest user turn so the interviewer always
  // reacts to what's currently on the canvas, while the cached system prefix
  // stays stable across turns.
  const diagram = serializeGraph(body.graph ?? { nodes: [], edges: [] });
  const messages = body.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (lastUser) {
    lastUser.content = `${lastUser.content}\n\n[Current diagram]\n${diagram}`;
  }

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        const chunks = getProvider().chat({
          model: MODELS.chat,
          system: buildInterviewerSystem(problem),
          messages,
          maxTokens: 700,
        });
        for await (const text of chunks) {
          controller.enqueue(encoder.encode(text));
        }
      } catch (e) {
        // The likeliest first-run failure for someone who just cloned this is
        // "not logged in", so say that rather than a generic shrug.
        const raw = e instanceof Error ? e.message : String(e);
        const looksLikeAuth = /auth|login|credential|unauthor|api key|401/i.test(raw);
        controller.enqueue(
          encoder.encode(
            looksLikeAuth
              ? "\n\n[Couldn't reach Claude. If you're using your own Claude subscription, run `claude login` in a terminal and try again.]"
              : "\n\n[The interviewer hit an error. Try again.]",
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
