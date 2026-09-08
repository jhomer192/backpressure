// Provider backed by the Claude Agent SDK (@anthropic-ai/claude-agent-sdk).
// The SDK spawns a Claude Code subprocess; we run it as a plain, tool-less LLM
// (no filesystem/agentic behavior) so it behaves like a single model call.
//
// ── BILLING ──────────────────────────────────────────────────────────────────
// This is a commercial product. Serving paying customers through a personal
// Max/Pro plan would be reselling it, so the PRODUCT RUNTIME must bill the
// pay-as-you-go API key. That is the default here, and nothing under app/
// overrides it.
//
// `allowOAuthLogin` is the single explicit exception, for LOCAL DEV TOOLING
// only — the calibration harness, i.e. Jack tuning his own rubrics on his own
// subscription. It's a constructor argument rather than an env var on purpose:
// an env var can be set in production by accident, an argument can only be
// passed by code you can grep for.
//
// Honest caveat: deleting CLAUDE_CODE_OAUTH_TOKEN is NOT airtight on a dev
// machine, since the spawned Claude Code can also pick up a logged-in session
// from ~/.claude. It IS sufficient on a deploy target (Vercel etc.), where no
// login file exists and the API key is the only credential present.
// ─────────────────────────────────────────────────────────────────────────────

import { query, type Options } from "@anthropic-ai/claude-agent-sdk";
import type { ChatInput, LlmProvider, LlmMessage, StructuredInput } from "./types";

export type AgentSdkOptions = {
  // Permit the subprocess to authenticate with a Claude Code OAuth/Max login.
  // Dev tooling only — never pass this from a request path.
  allowOAuthLogin?: boolean;
};

function subprocessEnv(allowOAuthLogin: boolean): Record<string, string | undefined> {
  const env = { ...process.env };
  if (!allowOAuthLogin) delete env.CLAUDE_CODE_OAUTH_TOKEN;
  return env;
}

function baseOptions(
  model: string,
  system: string,
  allowOAuthLogin: boolean,
): Options {
  return {
    model,
    systemPrompt: system,
    allowedTools: [], // no tools — a plain LLM call, no file/agent actions
    permissionMode: "dontAsk", // never block on an interactive permission prompt
    env: subprocessEnv(allowOAuthLogin),
  };
}

// The SDK takes a single prompt string, not a message array. For our short
// interview transcripts we replay prior turns as a labelled prefix; the
// interviewer persona lives in the (cached) system prompt.
function messagesToPrompt(messages: LlmMessage[]): string {
  if (messages.length === 1 && messages[0].role === "user") {
    return messages[0].content;
  }
  const transcript = messages
    .map((m) => `${m.role === "user" ? "Candidate" : "Interviewer"}: ${m.content}`)
    .join("\n\n");
  return `${transcript}\n\nReply as the interviewer to the candidate's latest message.`;
}

export function createAgentSdkProvider(
  { allowOAuthLogin = false }: AgentSdkOptions = {},
): LlmProvider {
  return {
    name: allowOAuthLogin ? "agent-sdk (oauth-permitted)" : "agent-sdk",

    async *chat({ model, system, messages }: ChatInput) {
      const response = query({
        prompt: messagesToPrompt(messages),
        options: {
          ...baseOptions(model, system, allowOAuthLogin),
          includePartialMessages: true,
        },
      });
      for await (const message of response) {
        if (message.type === "stream_event") {
          const event = message.event;
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            yield event.delta.text;
          }
        }
      }
    },

    async structured<T>({ model, system, prompt, tool }: StructuredInput): Promise<T> {
      const response = query({
        prompt,
        options: {
          ...baseOptions(model, system, allowOAuthLogin),
          outputFormat: { type: "json_schema", schema: tool.input_schema },
        },
      });
      for await (const message of response) {
        if (message.type === "result" && message.subtype !== "success") {
          throw new Error(`Agent SDK result: ${message.subtype}`);
        }
        if (message.type === "result" && message.subtype === "success") {
          if (message.structured_output != null) {
            return message.structured_output as T;
          }
          // Fallback: the SDK returned text instead of validated structured data.
          try {
            return JSON.parse(message.result) as T;
          } catch {
            throw new Error("Agent SDK returned no structured output.");
          }
        }
      }
      throw new Error("Agent SDK produced no result.");
    },
  };
}
