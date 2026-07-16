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

// Dev-only escape hatch: lets `npm run dev` exercise the real interview loop on
// the local Claude Code login when there's no API key, so the whole product can
// be tested end-to-end before Console billing exists.
//
// DOUBLE-GATED on purpose. It needs the explicit opt-in var AND a non-production
// build, so a deployed instance cannot serve paying customers off a personal
// Max plan even if the var leaks into its environment. Production always
// authenticates with ANTHROPIC_API_KEY. See the billing note in agent-sdk.ts.
export function devOAuthAllowed(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.LLM_ALLOW_OAUTH_DEV === "1"
  );
}

let cached: LlmProvider | null = null;

export function getProvider(): LlmProvider {
  if (cached) return cached;
  cached =
    activeBackend() === "anthropic-api"
      ? createAnthropicApiProvider()
      : createAgentSdkProvider({ allowOAuthLogin: devOAuthAllowed() });
  return cached;
}

// Configured = we have a credential the backend can actually use: a
// pay-as-you-go API key (the only thing production accepts), or the dev-only
// local login above.
export function llmConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY) || devOAuthAllowed();
}
