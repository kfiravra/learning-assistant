import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFakeLlm } from './fakeLlm';
import { openExerciseById } from './open-exercise';

// The fixed messages of ARCHITECTURE.md section 8, copied from there and not from the engine.
const incorrectWithoutLlmMessage = 'לא נכון. נסו שוב, או בקשו רמז.';
const safeSentence = 'אני לא יכול לתת את התשובה, אבל אשמח לעזור בצעד הבא.';

// A failed LLM call writes one line with console.error. Kept out of the output of the tests, and
// read by the tests of that line.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the log of a failed LLM call', () => {
  // Not a real key. The API quotes the key in the text of a 401, and the SDK keeps the request.
  const key = 'sk-proj-Zq7Lm2XvKTkB4RwN8YhC';

  // Named and shaped like the errors of the `openai` package: the class says what failed, and
  // `status` is the http status, which an error of the connection does not have.
  class AuthenticationError extends Error {
    status = 401;
    headers = { authorization: `Bearer ${key}` };
    constructor() {
      super(`401 Incorrect API key provided: ${key}. You can find your API key at the dashboard.`);
    }
  }
  class RateLimitError extends Error {
    status = 429;
  }
  class APIConnectionTimeoutError extends Error {
    status = undefined;
  }

  /** Everything that console.error was given, as text. */
  function loggedText(): string {
    return vi
      .mocked(console.error)
      .mock.calls.flat()
      .map((logged) => (typeof logged === 'string' ? logged : JSON.stringify(logged)))
      .join('\n');
  }

  function expectNoPartOfTheKey(text: string): void {
    const partLength = 4;
    for (let start = 0; start + partLength <= key.length; start += 1) {
      expect(text).not.toContain(key.slice(start, start + partLength));
    }
  }

  test('one line is written: the class name of the error and its http status, and nothing else', async () => {
    const llm = createFakeLlm();
    llm.queueFailure(new AuthenticationError());
    const exercise = openExerciseById('equation-1', llm);

    expect(await exercise.help()).toEqual({ kind: 'refusal', reason: 'assistant_unavailable' });

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('The LLM call failed: AuthenticationError 401');
  });

  test('the line holds no part of the key and nothing of the message of the error', async () => {
    const llm = createFakeLlm();
    llm.queueFailure(new AuthenticationError());
    const exercise = openExerciseById('animal-1', llm);

    await exercise.answer('My cat is small.');

    expect(loggedText()).toContain('AuthenticationError');
    expectNoPartOfTheKey(loggedText());
    expect(loggedText()).not.toContain('Incorrect API key');
    expect(loggedText()).not.toContain('Bearer');
    expect(loggedText()).not.toContain('\n');
  });

  test('the line is written also when the student still gets a fixed message', async () => {
    const llm = createFakeLlm();
    llm.queueFailure(new RateLimitError('429 You exceeded your current quota.'));
    const exercise = openExerciseById('equation-1', llm);

    expect(await exercise.answer('4')).toMatchObject({
      assistantResponse: { status: 'incorrect', message: incorrectWithoutLlmMessage },
    });

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('The LLM call failed: RateLimitError 429');
  });

  test('an error with no http status, such as a timeout, is logged with its class name alone', async () => {
    const llm = createFakeLlm();
    llm.queueFailure(new APIConnectionTimeoutError('Request timed out.'));
    const exercise = openExerciseById('equation-1', llm);

    await exercise.help();

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith(
      'The LLM call failed: APIConnectionTimeoutError, no http status',
    );
  });

  test('what is thrown and is no error is never printed, only named by its type', async () => {
    const llm = createFakeLlm();
    llm.queueFailure(`a text that is thrown, with the key ${key}`);
    llm.queueFailure({ status: '401', message: key });
    const exercise = openExerciseById('equation-1', llm);

    await exercise.help();
    await exercise.help();

    expect(console.error).toHaveBeenNthCalledWith(1, 'The LLM call failed: string, no http status');
    expect(console.error).toHaveBeenNthCalledWith(2, 'The LLM call failed: object, no http status');
    expectNoPartOfTheKey(loggedText());
  });

  test('a second call that fails is logged too', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('התשובה היא 5');
    llm.queueFailure(new RateLimitError('429 Too many requests.'));
    const exercise = openExerciseById('equation-1', llm);

    expect(await exercise.answer('4')).toMatchObject({
      assistantResponse: { message: safeSentence },
    });

    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('The LLM call failed: RateLimitError 429');
  });

  test('nothing is logged when the call succeeds, when no call is made and when there is no LLM', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('רמז');
    const withLlm = openExerciseById('equation-1', llm);
    const withoutLlm = openExerciseById('equation-1', null);

    await withLlm.help();
    await withLlm.answer('3x = 15');
    await withoutLlm.help();
    await withoutLlm.answer('4');

    expect(console.error).not.toHaveBeenCalled();
  });
});
