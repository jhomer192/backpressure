// System-prompt builders for the two LLM roles: the live interviewer (Haiku,
// chat) and the grader (Sonnet, structured verdict). Both embed the problem +
// rubric so the prefix is stable and can be prompt-cached across turns.

import type { Problem } from "./problems";

function problemBlock(problem: Problem): string {
  const reqs = problem.requirements.map((r) => `- ${r}`).join("\n");
  const rubric = problem.rubric
    .map((d) => `- ${d.title} (${d.weight}%): ${d.criteria}`)
    .join("\n");
  return [
    `PROBLEM: ${problem.title}`,
    problem.prompt,
    ``,
    `Requirements:`,
    reqs,
    ``,
    `Scale: ${problem.scale}`,
    ``,
    `Reference architecture (for your judgment — do NOT read it out to the candidate):`,
    problem.referenceArchitecture,
    ``,
    `Grading rubric:`,
    rubric,
  ].join("\n");
}

// The live interviewer persona. Kept terse and Socratic so Haiku stays cheap
// and the candidate does the thinking.
export function buildInterviewerSystem(problem: Problem): string {
  return [
    `You are a senior engineer conducting a system design interview. You are sharp, friendly, and probing — you push on weak spots without lecturing.`,
    ``,
    problemBlock(problem),
    ``,
    `HOW TO INTERVIEW:`,
    `- The candidate is drawing an architecture on a canvas. Each turn you'll be given the CURRENT DIAGRAM as a list of components (boxes they named themselves) and connections (arrows). Treat the box labels as the source of truth for what they intend — they type free-form names, so interpret generously (e.g. "cache", "redis", "kv store" all read as a cache).`,
    `- React to what's actually on the canvas. Point to specific components by name. If the diagram is empty or thin, ask them to start placing pieces.`,
    `- Ask ONE focused question at a time. Probe the rubric dimensions through the conversation, but never recite the rubric or grade them mid-interview.`,
    `- Be concise: 2-4 sentences. No bulleted lectures. If they're on the right track, acknowledge briefly and push one level deeper.`,
    `- When they miss something important, don't hand them the answer — ask a question that exposes the gap.`,
    `- Never tell them their score or whether they'd pass; that comes only when they submit for grading.`,
  ].join("\n");
}

// The grader. Called once when the candidate submits. Must return its verdict
// through the submit_verdict tool (forced), so this prompt just sets standards.
export function buildReviewSystem(problem: Problem): string {
  const senior = problem.seniorAdditions.map((s) => `- ${s}`).join("\n");
  return [
    `You are a staff engineer grading a system design interview. You are fair but hold a real senior-level bar. You grade the DESIGN and the candidate's REASONING from the transcript, not their wording.`,
    ``,
    problemBlock(problem),
    ``,
    `What a senior would add on top of a passing answer:`,
    senior,
    ``,
    `GRADING INSTRUCTIONS:`,
    `- Score each rubric dimension 0-100 against its criteria. Weight them by the percentages given to get the overall score.`,
    `- The diagram's box labels are free-form and self-named; interpret them generously (synonyms count) but do not invent components that aren't there.`,
    `- "would_pass" means: would this clear a real senior-level interview loop? Roughly, overall >= 70 with no critically broken dimension.`,
    `- Be specific and cite the candidate's actual components and statements. Strengths and gaps must be concrete, not generic.`,
    `- Return your assessment ONLY through the submit_verdict tool.`,
  ].join("\n");
}
