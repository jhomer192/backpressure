// Backend-agnostic LLM interface. Both the raw Messages API and the Claude
// Agent SDK implement this, so routes never import a concrete SDK — swapping
// backends is a one-line env change (see ./index.ts).

export type LlmMessage = { role: "user" | "assistant"; content: string };

// A forced-structured-output tool. Shaped to match Anthropic's tool schema so
// the raw-API provider can pass it through, but declared here so nothing above
// this layer depends on a specific SDK's types.
export type ToolSpec = {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
};

export type ChatInput = {
  model: string;
  system: string;
  messages: LlmMessage[];
  maxTokens: number;
};

export type StructuredInput = {
  model: string;
  system: string;
  prompt: string;
  tool: ToolSpec;
  maxTokens: number;
};

export interface LlmProvider {
  readonly name: string;
  /** Streaming chat completion — yields text chunks as they arrive. */
  chat(input: ChatInput): AsyncIterable<string>;
  /** Forced structured output matching `tool`'s JSON schema; returns the parsed object. */
  structured<T>(input: StructuredInput): Promise<T>;
}
