import { anthropic, hasAnthropicKey, MODELS } from "@/lib/anthropic";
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
  if (!hasAnthropicKey()) {
    return Response.json(
      { error: "The interviewer isn't configured yet (missing API key)." },
      { status: 503 },
    );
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

  const stream = anthropic.messages.stream({
    model: MODELS.chat,
    max_tokens: 700,
    system: [
      {
        type: "text",
        text: buildInterviewerSystem(problem),
        cache_control: { type: "ephemeral" },
      },
    ],
    messages,
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch {
        controller.enqueue(
          encoder.encode("\n\n[The interviewer hit an error. Try again.]"),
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
