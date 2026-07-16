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

// How the model call authenticates.
//
//   claude-code — the user's own Claude Code login on their own machine. This is
//                 what "clone it and run it" means: bring your own Claude, the
//                 token never leaves the laptop, and running Backpressure costs
//                 its author nothing. It's also exactly what Claude Code's OAuth
//                 is for, so no plan is being resold.
//   api-key     — a pay-as-you-go Console key. What a HOSTED instance must use:
//                 serving other people's interviews off one personal Max plan
//                 would be reselling it.
export type LlmAuth = "api-key" | "claude-code";

export function authMode(): LlmAuth {
  const explicit = process.env.LLM_AUTH;
  if (explicit === "api-key" || explicit === "claude-code") return explicit;
  // Zero-config default: a key wins when present (a hosted deploy sets one),
  // otherwise use the local Claude Code login so a fresh clone just runs.
  return process.env.ANTHROPIC_API_KEY ? "api-key" : "claude-code";
}

let cached: LlmProvider | null = null;

export function getProvider(): LlmProvider {
  if (cached) return cached;
  // The raw Messages API can only authenticate with a key; only the Agent SDK
  // can use a Claude Code login.
  if (activeBackend() === "anthropic-api") {
    cached = createAnthropicApiProvider();
  } else {
    cached = createAgentSdkProvider({
      allowOAuthLogin: authMode() === "claude-code",
    });
  }
  return cached;
}

// Whether we have a usable credential. In claude-code mode we can't know
// without making a call — if they aren't logged in, the provider throws and the
// route surfaces it (see notConfiguredMessage).
export function llmConfigured(): boolean {
  if (authMode() === "claude-code") return activeBackend() === "agent-sdk";
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

// What to tell the user when llmConfigured() is false. A self-hoster and a
// deploy operator have completely different problems, so don't give them the
// same sentence.
export function notConfiguredMessage(): string {
  if (authMode() === "claude-code") {
    return "The interviewer needs the Claude Agent SDK backend to use your Claude Code login. Unset LLM_BACKEND=anthropic-api, or set ANTHROPIC_API_KEY instead.";
  }
  return "The interviewer isn't configured yet — set ANTHROPIC_API_KEY, or run `claude login` and leave ANTHROPIC_API_KEY unset to use your own Claude subscription.";
}
