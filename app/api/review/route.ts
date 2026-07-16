import { getProvider, llmConfigured, MODELS } from "@/lib/llm";
import { type Graph } from "@/lib/graph";
import { buildReviewSystem, buildSubmission } from "@/lib/prompts";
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
  if (!llmConfigured()) {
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

  const submission = buildSubmission(
    body.graph ?? { nodes: [], edges: [] },
    body.messages ?? [],
  );

  try {
    const verdict = await getProvider().structured<Verdict>({
      model: MODELS.review,
      system: buildReviewSystem(problem),
      prompt: submission,
      tool: VERDICT_TOOL,
      maxTokens: 1500,
    });
    return Response.json({ verdict });
  } catch {
    return Response.json(
      { error: "Grading hit an error. Try again." },
      { status: 502 },
    );
  }
}
