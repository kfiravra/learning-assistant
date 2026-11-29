import OpenAI from 'openai';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface LlmJsonSchema {
  /** The API asks for a name: letters, digits, underscores and dashes. */
  name: string;
  schema: Record<string, unknown>;
}

/** Everything outside this file sees the LLM only through this interface. */
export interface Llm {
  /**
   * Resolves to the parsed JSON, which is `unknown` until the caller checks its shape. Rejects when
   * the call fails (a timeout, an API error) or when the text that came back is not JSON.
   */
  generateJson(messages: LlmMessage[], jsonSchema: LlmJsonSchema): Promise<unknown>;
}

// The model reasons before it answers and its default effort is medium. One student action may
// wait for two calls, so the effort is the lowest that still thinks.
const reasoningEffort = 'low';

/** null when there is no key: the server still runs, and what needs the LLM says so. */
export function createLlm({
  apiKey,
  model,
  timeoutMs,
}: {
  apiKey: string | null;
  model: string;
  timeoutMs: number;
}): Llm | null {
  if (apiKey === null) {
    return null;
  }

  // The defaults of the SDK are 10 minutes and two retries. No retry here: the longest wait of a
  // student is a decision, and the student's next click is the retry.
  const client = new OpenAI({ apiKey, timeout: timeoutMs, maxRetries: 0 });

  return {
    async generateJson(messages, jsonSchema) {
      const response = await client.responses.create({
        model,
        input: messages,
        reasoning: { effort: reasoningEffort },
        // Nothing here reads a stored response, so the text of a student is not kept for it.
        store: false,
        text: {
          format: {
            type: 'json_schema',
            name: jsonSchema.name,
            strict: true,
            schema: jsonSchema.schema,
          },
        },
      });
      // A refusal or a response cut short is empty or not JSON: the parse throws, and that is a failed call.
      const parsed: unknown = JSON.parse(response.output_text);
      return parsed;
    },
  };
}
