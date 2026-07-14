import { anthropic, hasAnthropicKey, MODELS } from "@/lib/anthropic";
import { serializeGraph, type Graph } from "@/lib/graph";
import { buildReviewSystem } from "@/lib/prompts";
import { getProblem } from "@/lib/problems";
import { VERDICT_TOOL, type Verdict } from "@/lib/verdict";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ChatMessage = { role: "user" | "assistant"; content: string };
type ReviewBody = {
  problemId: string;
  graph: Graph;
  messages: ChatMessage[];
};

export async function POST(req: Request) {
  if (!hasAnthropicKey()) {
    return Response.json(
      { error: "Grading isn't configured yet (missing API key)." },
      { status: 503 },
    );
  }

  let body: ReviewBody;
  try {
    body = (await req.json()) as ReviewBody;
  } catch {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  const problem = getProblem(body.problemId);
  if (!problem) {
    return Response.json({ error: "Unknown problem." }, { status: 400 });
  }

  const diagram = serializeGraph(body.graph ?? { nodes: [], edges: [] });
  const transcript = (body.messages ?? [])
    .map((m) => `${m.role === "user" ? "Candidate" : "Interviewer"}: ${m.content}`)
    .join("\n\n");

  const submission = [
    `The candidate has submitted their design for grading.`,
    ``,
    `FINAL DIAGRAM:`,
    diagram,
    ``,
    `INTERVIEW TRANSCRIPT:`,
    transcript || "(no conversation — grade on the diagram alone)",
    ``,
    `Grade this now. Call submit_verdict with one dimension entry per rubric dimension, in rubric order.`,
  ].join("\n");

  try {
    const res = await anthropic.messages.create({
      model: MODELS.review,
      max_tokens: 1500,
      system: [
        {
          type: "text",
          text: buildReviewSystem(problem),
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [VERDICT_TOOL],
      tool_choice: { type: "tool", name: VERDICT_TOOL.name },
      messages: [{ role: "user", content: submission }],
    });

    const toolUse = res.content.find((b) => b.type === "tool_use");
    if (!toolUse || toolUse.type !== "tool_use") {
      return Response.json(
        { error: "Grading failed to produce a verdict." },
        { status: 502 },
      );
    }

    return Response.json({ verdict: toolUse.input as Verdict });
  } catch {
    return Response.json(
      { error: "Grading hit an error. Try again." },
      { status: 502 },
    );
  }
}
