// The shape of a graded verdict. Shared by the /api/review route (which forces
// the model to emit exactly this via a tool call) and the UI that renders it.

import type { ToolSpec } from "./llm/types";

export type DimensionScore = {
  key: string;
  title: string;
  score: number; // 0-100
  comment: string;
};

export type Verdict = {
  overall: number; // 0-100, weighted
  wouldPass: boolean;
  summary: string;
  dimensions: DimensionScore[];
  strengths: string[];
  gaps: string[];
  seniorNextSteps: string[];
};

// JSON Schema for the forced tool call. Kept in sync with Verdict above.
//
// The `dimensions` array is bounded to EXACTLY the rubric's dimension count
// (min == max == dimensionCount) so the schema — which the Agent SDK enforces
// via outputFormat: json_schema — structurally guarantees one verdict row per
// rubric dimension. Prose alone doesn't hold: on a weak/vacant design the grader
// otherwise stochastically collapses everything into one "didn't address it"
// dimension or splits into extras, and the UI renders these 1:1 with the rubric.
export function verdictTool(dimensionCount: number): ToolSpec {
  return {
  name: "submit_verdict",
  description:
    "Submit the final graded verdict for the candidate's system design.",
  input_schema: {
    type: "object",
    properties: {
      overall: {
        type: "number",
        description: "Overall weighted score, 0-100.",
      },
      wouldPass: {
        type: "boolean",
        description: "Would this clear a real senior-level interview loop?",
      },
      summary: {
        type: "string",
        description: "2-3 sentence overall assessment, specific to their design.",
      },
      dimensions: {
        type: "array",
        minItems: dimensionCount,
        maxItems: dimensionCount,
        description: `Exactly ${dimensionCount} entries — one per rubric dimension, in rubric order. Score an ignored dimension near zero; never omit, merge, or add one.`,
        items: {
          type: "object",
          properties: {
            key: { type: "string", description: "Rubric dimension key." },
            title: { type: "string", description: "Rubric dimension title." },
            score: { type: "number", description: "0-100 for this dimension." },
            comment: {
              type: "string",
              description: "1-2 sentences citing their actual design.",
            },
          },
          required: ["key", "title", "score", "comment"],
        },
      },
      strengths: {
        type: "array",
        items: { type: "string" },
        description: "Concrete things they did well.",
      },
      gaps: {
        type: "array",
        items: { type: "string" },
        description: "Concrete things missing or wrong.",
      },
      seniorNextSteps: {
        type: "array",
        items: { type: "string" },
        description: "What a senior would add on top of a passing answer.",
      },
    },
    required: [
      "overall",
      "wouldPass",
      "summary",
      "dimensions",
      "strengths",
      "gaps",
      "seniorNextSteps",
    ],
  },
  };
}
