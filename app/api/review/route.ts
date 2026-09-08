import { getProvider, llmConfigured, notConfiguredMessage, MODELS } from "@/lib/llm";
import { type Graph } from "@/lib/graph";
import { buildReviewSystem, buildSubmission } from "@/lib/prompts";
import { getProblem } from "@/lib/problems";
import { normalizeVerdict, verdictTool } from "@/lib/verdict";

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
    return Response.json({ error: notConfiguredMessage() }, { status: 503 });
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

  const grade = async () =>
    normalizeVerdict(
      await getProvider().structured<unknown>({
        model: MODELS.review,
        system: buildReviewSystem(problem),
        prompt: submission,
        tool: verdictTool(problem.rubric.length),
        maxTokens: 1500,
      }),
      problem.rubric.length,
    );

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return Response.json({ verdict: await grade() });
    } catch (err) {
      lastError = err;
    }
  }
  console.error("[api/review] grading failed:", lastError);
  return Response.json(
    { error: "Grading hit an error. Try again." },
    { status: 502 },
  );
}
