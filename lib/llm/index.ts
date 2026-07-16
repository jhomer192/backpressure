// LLM backend selector. Everything above this layer (the API routes) talks to
// the LlmProvider interface only, so switching backends is a one-line env
// change: set LLM_BACKEND=anthropic-api to fall back to raw Messages API calls.

import type { LlmProvider } from "./types";
import { createAgentSdkProvider } from "./agent-sdk";
import { createAnthropicApiProvider } from "./anthropic-api";

export type { LlmProvider, LlmMessage, ToolSpec } from "./types";

// Model tiering keeps cost to a low single-digit % of a subscription: cheap
// Haiku for the many chat turns, Sonnet for the one graded verdict.
export const MODELS = {
  chat: "claude-haiku-4-5-20251001",
  review: "claude-sonnet-5",
} as const;

export type LlmBackend = "agent-sdk" | "anthropic-api";

// Default to the Agent SDK; flip to the raw API with LLM_BACKEND=anthropic-api.
export function activeBackend(): LlmBackend {
  return process.env.LLM_BACKEND === "anthropic-api"
    ? "anthropic-api"
    : "agent-sdk";
}

let cached: LlmProvider | null = null;

export function getProvider(): LlmProvider {
  if (cached) return cached;
  cached =
    activeBackend() === "anthropic-api"
      ? createAnthropicApiProvider()
      : createAgentSdkProvider();
  return cached;
}

// Both backends authenticate with a pay-as-you-go API key.
export function llmConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}
