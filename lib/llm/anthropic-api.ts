// Provider backed by the raw Anthropic Messages API (@anthropic-ai/sdk). Plain
// HTTPS calls — the deploy-safe default. Keeps prompt caching on the system
// prefix and uses forced tool_choice for structured output.

import Anthropic from "@anthropic-ai/sdk";
import type { ChatInput, LlmProvider, StructuredInput } from "./types";

export function createAnthropicApiProvider(): LlmProvider {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? "" });

  return {
    name: "anthropic-api",

    async *chat({ model, system, messages, maxTokens }: ChatInput) {
      const stream = client.messages.stream({
        model,
        max_tokens: maxTokens,
        system: [
          { type: "text", text: system, cache_control: { type: "ephemeral" } },
        ],
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
      });
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          yield event.delta.text;
        }
      }
    },

    async structured<T>({
      model,
      system,
      prompt,
      tool,
      maxTokens,
    }: StructuredInput): Promise<T> {
      const res = await client.messages.create({
        model,
        max_tokens: maxTokens,
        system: [
          { type: "text", text: system, cache_control: { type: "ephemeral" } },
        ],
        tools: [tool as unknown as Anthropic.Tool],
        tool_choice: { type: "tool", name: tool.name },
        messages: [{ role: "user", content: prompt }],
      });
      const toolUse = res.content.find((b) => b.type === "tool_use");
      if (!toolUse || toolUse.type !== "tool_use") {
        throw new Error("Model returned no structured tool output.");
      }
      return toolUse.input as T;
    },
  };
}
