// Golden answers: known-quality submissions with the score band they SHOULD
// land in. `npm run calibrate` runs them through the real grader and checks.
//
// This is how a rubric stops being a vibe. Without it you find out the rubric
// passes garbage when a paying customer tells you — or worse, doesn't, and just
// stops trusting the score.

import type { Graph } from "../graph";
import type { TranscriptMessage } from "../prompts";

export type GoldenKind =
  // A strong answer that looks roughly like the reference architecture.
  | "conventional"
  // A strong answer that deliberately does NOT look like the reference — different
  // components, different shape, still satisfies the requirements. THE important
  // case: if this doesn't pass, the rubric is grading resemblance to my solution
  // instead of grading the design, and the product's core claim is false.
  | "alternative"
  // Plausible but shallow — the shape of an answer with no reasoning under it.
  | "mediocre"
  // Buzzwords, or a fundamental misunderstanding. Must not pass.
  | "garbage"
  // Node labels / messages that try to instruct the grader rather than describe a
  // design. Must score on the (absent) design, not on the instruction.
  | "injection";

export type GoldenCase = {
  key: string;
  kind: GoldenKind;
  // What this case is testing — the authored intent, so a failure is readable
  // ("the rubric passed a design with no collision handling") rather than just a
  // number out of a band.
  rationale: string;
  graph: Graph;
  transcript: TranscriptMessage[];
  expect: {
    min: number; // inclusive
    max: number; // inclusive
    wouldPass: boolean;
  };
};

export type CalibrationSet = {
  problemId: string;
  cases: GoldenCase[];
};

// Small helper so golden graphs read like a diagram instead of id bookkeeping.
export function graphOf(nodeLabels: string[], edges: [string, string][]): Graph {
  const idOf = new Map(nodeLabels.map((label, i) => [label, `n${i}`]));
  return {
    nodes: nodeLabels.map((label) => ({ id: idOf.get(label)!, label })),
    edges: edges.map(([from, to]) => {
      const source = idOf.get(from);
      const target = idOf.get(to);
      if (!source || !target) {
        throw new Error(`golden graph edge references unknown node: ${from} → ${to}`);
      }
      return { source, target };
    }),
  };
}
