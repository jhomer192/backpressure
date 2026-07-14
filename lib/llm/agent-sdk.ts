// Provider backed by the Claude Agent SDK (@anthropic-ai/claude-agent-sdk).
// The SDK spawns a Claude Code subprocess; we run it as a plain, tool-less LLM
// (no filesystem/agentic behavior) so it behaves like a single model call.
//
// BILLING: this is a commercial product, so it MUST bill a pay-as-you-go API
// key, never Jack's Max/OAuth login. We guarantee that by stripping any OAuth
// token from the subprocess environment — with no OAuth token present and
// ANTHROPIC_API_KEY set, the SDK can only authenticate via the API key (Console
// billing). See [[project_backpressure]].

import { query, type Options } from "@anthropic-ai/claude-agent-sdk";
import type { ChatInput, LlmProvider, LlmMessage, StructuredInput } from "./types";

// Subprocess env with the Max/OAuth login scrubbed, so it can only authenticate
// via ANTHROPIC_API_KEY (pay-as-you-go).
function apiKeyOnlyEnv(): Record<string, string | undefined> {
  const env = { ...process.env };
  delete env.CLAUDE_CODE_OAUTH_TOKEN;
  return env;
}

function baseOptions(model: string, system: string): Options {
  return {
    model,
    systemPrompt: system,
    allowedTools: [], // no tools — a plain LLM call, no file/agent actions
    permissionMode: "dontAsk", // never block on an interactive permission prompt
    env: apiKeyOnlyEnv(), // strip OAuth token → forces API-key (Console) billing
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

export function createAgentSdkProvider(): LlmProvider {
  return {
    name: "agent-sdk",

    async *chat({ model, system, messages }: ChatInput) {
      const response = query({
        prompt: messagesToPrompt(messages),
        options: { ...baseOptions(model, system), includePartialMessages: true },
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
          ...baseOptions(model, system),
          outputFormat: { type: "json_schema", schema: tool.input_schema },
        },
      });
      for await (const message of response) {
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
