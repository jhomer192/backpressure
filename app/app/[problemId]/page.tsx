import { notFound } from "next/navigation";
import Workspace from "@/components/Workspace";
import { PROBLEMS, getProblem } from "@/lib/problems";

// The problem set is static content, so pre-render every workspace route.
export function generateStaticParams() {
  return PROBLEMS.map((p) => ({ problemId: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ problemId: string }>;
}) {
  const { problemId } = await params;
  const problem = getProblem(problemId);
  return { title: problem ? `${problem.title} — Backpressure` : "Backpressure" };
}

export default async function ProblemWorkspacePage({
  params,
}: {
  params: Promise<{ problemId: string }>;
}) {
  const { problemId } = await params;
  const problem = getProblem(problemId);
  if (!problem) notFound();

  return <Workspace problem={problem} />;
}
