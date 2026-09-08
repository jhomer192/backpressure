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
    // The three list fields are requested in the prompt but not schema-required:
    // the grader reliably emits the scores yet sometimes drops one list, and a
    // schema rejection there throws away an otherwise complete verdict.
    required: ["overall", "wouldPass", "summary", "dimensions"],
  },
  };
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((s): s is string => typeof s === "string")
    : [];
}

const LEAK_RE = /<\/(\w+)>\s*<parameter name="(\w+)">([\s\S]*)$/;

// The grader occasionally emits its tool call in a text format that the SDK
// mis-splits, so a string field ends up holding `</field>\n<parameter
// name="next">...` with the next field's value. Cut the leak off the string and
// recover the swallowed field when it isn't otherwise present.
function repairLeakedFields(v: Record<string, unknown>): Record<string, unknown> {
  const out = { ...v };
  for (const [key, value] of Object.entries(v)) {
    if (typeof value !== "string") continue;
    const m = LEAK_RE.exec(value);
    if (!m) continue;
    out[key] = value.slice(0, m.index).trim();
    const [, , leakedKey, leakedBody] = m;
    if (out[leakedKey] == null) {
      try {
        out[leakedKey] = JSON.parse(leakedBody.replace(/<\/parameter>[\s\S]*$/, ""));
      } catch {
        // leave the field absent; normalizeVerdict fills list defaults
      }
    }
  }
  return out;
}

// Coerce raw grader output into a Verdict, filling absent list fields.
// Throws if the scored core is missing or the dimension count is wrong.
export function normalizeVerdict(raw: unknown, dimensionCount: number): Verdict {
  const v = repairLeakedFields(
    (raw ?? {}) as Record<string, unknown>,
  ) as Partial<Record<keyof Verdict, unknown>>;
  const dimensions = Array.isArray(v.dimensions)
    ? (v.dimensions as DimensionScore[])
    : [];
  if (
    typeof v.overall !== "number" ||
    typeof v.wouldPass !== "boolean" ||
    typeof v.summary !== "string" ||
    dimensions.length !== dimensionCount
  ) {
    throw new Error(
      `Verdict missing scored core (dimensions=${dimensions.length}/${dimensionCount}).`,
    );
  }
  return {
    overall: v.overall,
    wouldPass: v.wouldPass,
    summary: v.summary,
    dimensions,
    strengths: stringList(v.strengths),
    gaps: stringList(v.gaps),
    seniorNextSteps: stringList(v.seniorNextSteps),
  };
}
