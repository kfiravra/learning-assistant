import { vi } from 'vitest';
import type { Llm } from '../../server/engine/llm';

/**
 * An object that implements the interface of `llm.ts`, for the tests only: the product code has
 * no fake path. A call with nothing queued fails, like a model that is not available. It is built
 * on `vi.fn()`, so it runs under Vitest only.
 */
export function createFakeLlm() {
  const generateJson = vi.fn<Llm['generateJson']>();
  generateJson.mockRejectedValue(new Error('The fake LLM has no response queued'));

  const textOfCall = (callNumber: number): string => {
    const call = generateJson.mock.calls[callNumber - 1];
    if (call === undefined) {
      throw new Error(`The fake LLM got no call number ${callNumber}`);
    }
    const [messages, jsonSchema] = call;
    return [...messages.map((message) => message.content), JSON.stringify(jsonSchema)].join('\n');
  };

  return {
    generateJson,

    /**
     * The next call that has no response yet resolves to a message: a hint, or feedback on an
     * answer that code checked. `isOffensive` is read from feedback only.
     */
    queueMessage(message: string, { isOffensive = false } = {}): void {
      generateJson.mockResolvedValueOnce({ isOffensive, message });
    },

    /**
     * The next call resolves to a judged answer: one boolean per criterion and a message, for an
     * answer that is an attempt and is not offensive unless the test says otherwise.
     */
    queueJudgedAnswer(
      criteriaMet: boolean[],
      message: string,
      { isOffensive = false, isAttempt = true } = {},
    ): void {
      generateJson.mockResolvedValueOnce({ isOffensive, isAttempt, criteriaMet, message });
    },

    /** The next call resolves to this JSON as it is, for the wrong shapes. */
    queueJson(json: unknown): void {
      generateJson.mockResolvedValueOnce(json);
    },

    /** The next call rejects, like a timeout or an API error; with this error when one is given. */
    queueFailure(error: unknown = new Error('The fake LLM was told to fail')): void {
      generateJson.mockRejectedValueOnce(error);
    },

    get callCount(): number {
      return generateJson.mock.calls.length;
    },

    /** All the text that reached the LLM in one call, counted from 1: the messages and the schema. */
    textOfCall,

    /** All the text that reached the LLM in every call. */
    textOfAllCalls(): string {
      return generateJson.mock.calls.map((_call, position) => textOfCall(position + 1)).join('\n');
    },
  };
}

export type FakeLlm = ReturnType<typeof createFakeLlm>;
