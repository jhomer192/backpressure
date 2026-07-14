import Anthropic from "@anthropic-ai/sdk";

// Server-side only. Uses a real pay-as-you-go API key (commercial use) — never
// Jack's Max/OAuth token. Missing key fails loud at call time, not import time,
// so the app still builds/renders without it.
export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY ?? "",
});

// Model tiering keeps cost to single-digit % of a $20 sub: cheap Haiku for the
// many chat turns, Sonnet for the one graded verdict.
export const MODELS = {
  chat: "claude-haiku-4-5-20251001",
  review: "claude-sonnet-5",
} as const;

export function hasAnthropicKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}
