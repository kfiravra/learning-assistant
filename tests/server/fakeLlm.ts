import { vi } from 'vitest';
import type { Llm } from '../../server/engine/llm';
import { screeningSchemaName } from '../../server/engine/prompt';

/**
 * An object that implements the interface of `llm.ts`, for the tests only: the product code has
 * no fake path. It is built on `vi.fn()`, so it runs under Vitest only.
 *
 * It keeps two kinds of call apart, by the name of the schema they ask for. The calls of the tutor
 * (a hint, feedback, a judgement) take their responses from a queue, and a call with nothing queued
 * fails, like a model that is not available. The screening calls find every text appropriate
 * unless a test says otherwise, so a test of the tutor queues and counts the tutor's calls only.
 */
export function createFakeLlm() {
  const tutorCall = vi.fn<Llm['generateJson']>();
  tutorCall.mockRejectedValue(new Error('The fake LLM has no response queued'));

  const screeningCall = vi.fn<Llm['generateJson']>();
  screeningCall.mockResolvedValue({ appropriate: true });

  const textOfCall = (callNumber: number): string => {
    const call = tutorCall.mock.calls[callNumber - 1];
    if (call === undefined) {
      throw new Error(`The fake LLM got no call number ${callNumber} of the tutor`);
    }
    const [messages, jsonSchema] = call;
    return [...messages.map((message) => message.content), JSON.stringify(jsonSchema)].join('\n');
  };

  const generateJson: Llm['generateJson'] = (messages, jsonSchema) =>
    jsonSchema.name === screeningSchemaName
      ? screeningCall(messages, jsonSchema)
      : tutorCall(messages, jsonSchema);

  return {
    generateJson,

    /** The calls of the tutor as `vi.fn()` recorded them, for a test that reads one of them. */
    tutorCall,
    /** The screening calls, kept apart from the calls of the tutor. */
    screeningCall,

    /** The next call of the tutor that has no response yet resolves to a message. */
    queueMessage(message: string): void {
      tutorCall.mockResolvedValueOnce({ message });
    },

    /**
     * The next call of the tutor resolves to a judged answer: one boolean per criterion and a
     * message, for an answer that is an attempt unless the test says otherwise.
     */
    queueJudgedAnswer(criteriaMet: boolean[], message: string, { isAttempt = true } = {}): void {
      tutorCall.mockResolvedValueOnce({ isAttempt, criteriaMet, message });
    },

    /** The next call of the tutor resolves to this JSON as it is, for the wrong shapes. */
    queueJson(json: unknown): void {
      tutorCall.mockResolvedValueOnce(json);
    },

    /** The next call of the tutor rejects, like a timeout or an API error; with this error when one is given. */
    queueFailure(error: unknown = new Error('The fake LLM was told to fail')): void {
      tutorCall.mockRejectedValueOnce(error);
    },

    /** The next screening call finds the text fit for a classroom, or not. */
    queueScreening(appropriate: boolean): void {
      screeningCall.mockResolvedValueOnce({ appropriate });
    },

    /** The next screening call resolves to this JSON as it is, for the wrong shapes. */
    queueScreeningJson(json: unknown): void {
      screeningCall.mockResolvedValueOnce(json);
    },

    /** The next screening call rejects, like a timeout or an API error. */
    queueFailedScreening(): void {
      screeningCall.mockRejectedValueOnce(new Error('The fake LLM was told to fail the screening'));
    },

    /** How many calls of the tutor were made. Screening calls are counted apart. */
    get callCount(): number {
      return tutorCall.mock.calls.length;
    },

    get screeningCallCount(): number {
      return screeningCall.mock.calls.length;
    },

    /** All the text that reached the LLM in one call of the tutor, counted from 1: the messages and the schema. */
    textOfCall,

    /** All the text that reached the LLM in every call of the tutor. */
    textOfAllCalls(): string {
      return tutorCall.mock.calls.map((_call, position) => textOfCall(position + 1)).join('\n');
    },

    /** The text that reached the LLM in one screening call, counted from 1. */
    textOfScreeningCall(callNumber: number): string {
      const call = screeningCall.mock.calls[callNumber - 1];
      if (call === undefined) {
        throw new Error(`The fake LLM got no screening call number ${callNumber}`);
      }
      return call[0].map((message) => message.content).join('\n');
    },
  };
}

export type FakeLlm = ReturnType<typeof createFakeLlm>;
