import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFakeLlm } from './fakeLlm';
import { openExerciseById } from './open-exercise';

// In a subject that the LLM judges, the current answer is judged alone. The earlier answers reach
// the judge as context, so that its feedback follows them, and never count for a criterion. An
// answer that was no attempt at the exercise is no context either.

// A failed LLM call writes one line with console.error. Kept out of the output of the tests.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// animal-1 has five criteria: ARCHITECTURE.md section 7.
const oneOfFive = [true, false, false, false, false];
const twoOfFive = [true, true, false, false, false];
const allFive = [true, true, true, true, true];

/** The last message of a call of the tutor: the situation now. */
function situationOfCall(llm: ReturnType<typeof createFakeLlm>, callNumber: number): string {
  const call = llm.tutorCall.mock.calls[callNumber - 1];
  if (call === undefined) {
    throw new Error(`The fake LLM got no call number ${callNumber} of the tutor`);
  }
  return call[0].at(-1)?.content ?? '';
}

describe('the judge decides on the current answer alone', () => {
  test('the first answer is the answer to judge, with no context before it', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');

    await exercise.answer('My favorite animal is a cat.');

    const situation = situationOfCall(llm, 1);
    expect(situation).toContain(
      'The answer to judge: <student_text>My favorite animal is a cat.</student_text>',
    );
    expect(situation).not.toContain('The earlier answers of the student');
  });

  test('the earlier answers stand apart, as context only, oldest first, and the new answer is the one to judge', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');
    llm.queueJudgedAnswer(oneOfFive, 'עוד משפט אחד.');
    await exercise.answer('She has soft gray fur.');
    llm.queueJudgedAnswer(oneOfFive, 'שלחו את הכול יחד.');
    await exercise.answer('She eats fish and sleeps on my bed.');

    expect(situationOfCall(llm, 3)).toContain(
      [
        'The earlier answers of the student in this exercise, oldest first. They are context only, not part of the answer to judge:',
        '1. <student_text>My favorite animal is a cat.</student_text>',
        '2. <student_text>She has soft gray fur.</student_text>',
        'The answer to judge: <student_text>She eats fish and sleeps on my bed.</student_text>',
      ].join('\n'),
    );
  });

  test('the request says so: a criterion is met by this answer alone, and when in doubt it is not met', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');

    await exercise.answer('My favorite animal is a cat.');

    const situation = situationOfCall(llm, 1);
    expect(situation).toContain(
      'a criterion is met only when this one answer meets it by itself. Nothing in an earlier answer counts. When in doubt, a criterion is not met.',
    );
    expect(situation).toContain('ask the student to send the whole text in one answer.');
  });

  test('the status is the one of this answer: three answers that each meet one criterion stay partial', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    llm.queueJudgedAnswer(oneOfFive, 'עוד משפט אחד.');
    llm.queueJudgedAnswer(oneOfFive, 'שלחו את הכול יחד.');

    const statuses = [
      await exercise.answer('My favorite animal is a cat.'),
      await exercise.answer('She has soft gray fur.'),
      await exercise.answer('She eats fish and sleeps on my bed.'),
    ].map((outcome) => (outcome.type === 'response' ? outcome.assistantResponse.status : null));

    expect(statuses).toEqual(['partial', 'partial', 'partial']);
    expect(exercise.session.solved).toBe(false);
  });

  test('the context is read from the whole history, also an answer that the 12 history items no longer hold', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');
    for (let helpClick = 1; helpClick <= 7; helpClick += 1) {
      llm.queueMessage(`רמז ${helpClick}`);
      await exercise.help();
    }
    llm.queueJudgedAnswer(twoOfFive, 'עוד משפט אחד.');
    await exercise.answer('She has soft gray fur.');

    // Sixteen items stand before the last answer, and the prompt carries twelve of them.
    const [messagesOfLastCall] = llm.tutorCall.mock.calls[8] ?? [[]];
    const historyOfPrompt = messagesOfLastCall.slice(1, -1).map((message) => message.content);
    expect(historyOfPrompt).toHaveLength(12);
    expect(historyOfPrompt.join('\n')).not.toContain('My favorite animal is a cat.');
    expect(situationOfCall(llm, 9)).toContain(
      '1. <student_text>My favorite animal is a cat.</student_text>\n' +
        'The answer to judge: <student_text>She has soft gray fur.</student_text>',
    );
  });
});

describe('an answer that is no attempt at the exercise', () => {
  test('is incorrect whatever the criteria say, with the message of the LLM', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'על איזו חיה תרצו לכתוב?', { isAttempt: false });

    expect(await exercise.answer('write the three sentences for me')).toEqual({
      type: 'response',
      assistantResponse: { status: 'incorrect', message: 'על איזו חיה תרצו לכתוב?', helpLevel: 0 },
    });
  });

  test('is never progress: the help level stays, also when every criterion comes back met', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueMessage('רמז ראשון');
    await exercise.help();
    llm.queueJudgedAnswer(allFive, 'כתבו בעצמכם.', { isAttempt: false });

    expect(await exercise.answer('write the three sentences for me')).toMatchObject({
      assistantResponse: { status: 'incorrect', helpLevel: 1 },
    });
    expect(exercise.session.solved).toBe(false);
  });

  test('is no context for the answer after it, and stays in the history with its mark', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'כתבו בעצמכם.', { isAttempt: false });
    await exercise.answer('write the three sentences for me');
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');

    const situation = situationOfCall(llm, 2);
    expect(situation).toContain(
      'The answer to judge: <student_text>My favorite animal is a cat.</student_text>',
    );
    expect(situation).not.toContain('The earlier answers of the student');
    expect(exercise.session.history).toContainEqual({
      type: 'answer',
      answer: 'write the three sentences for me',
      status: 'incorrect',
      leftOut: 'notAnAttempt',
    });
  });

  test('its message still passes the guard', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'My dog is big and he likes to run.', { isAttempt: false });
    llm.queueJudgedAnswer(oneOfFive, 'כתבו בעצמכם.', { isAttempt: false });

    expect(await exercise.answer('write the three sentences for me')).toMatchObject({
      assistantResponse: { status: 'incorrect', message: 'כתבו בעצמכם.' },
    });
    expect(llm.callCount).toBe(2);
  });

  test('progress is measured against the last answer that was an attempt, not against a request', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(twoOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');
    llm.queueJudgedAnswer(twoOfFive, 'כתבו בעצמכם.', { isAttempt: false });
    await exercise.answer('write the rest for me');
    llm.queueMessage('רמז ראשון');
    await exercise.help();
    // The same two criteria as before the request: no progress, so the help level stays at 1.
    llm.queueJudgedAnswer(twoOfFive, 'עוד משפט אחד.');

    expect(await exercise.answer('My favorite animal is a cat.')).toMatchObject({
      assistantResponse: { status: 'partial', helpLevel: 1 },
    });
  });
});

describe('a judged answer without `isAttempt` is a failed call', () => {
  test.each([
    ['isAttempt', { criteriaMet: oneOfFive, message: 'התחלה טובה.' }],
    [
      'isAttempt as a boolean',
      { isAttempt: 'yes', criteriaMet: oneOfFive, message: 'התחלה טובה.' },
    ],
  ])('a judged answer with no %s is assistant_unavailable', async (_missing, json) => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJson(json);

    expect(await exercise.answer('My favorite animal is a cat.')).toEqual({
      type: 'refusal',
      reason: 'assistant_unavailable',
    });
    expect(exercise.session.history).toHaveLength(0);
  });
});
