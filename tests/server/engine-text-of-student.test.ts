import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFakeLlm } from './fakeLlm';
import { openExerciseById } from './open-exercise';

// What the student wrote for an exercise as one text: every answer is judged with the ones before
// it, and an answer that is offensive or is no attempt at the exercise is left out of that text.

// The fixed messages of ARCHITECTURE.md section 8, copied from there and not from the engine.
const respectfulLanguageMessage = 'בואו נשמור על שפה מכבדת. כתבו את התשובה שלכם לתרגיל.';
const incorrectWithoutLlmMessage = 'לא נכון. נסו שוב, או בקשו רמז.';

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
const threeOfFive = [true, true, true, false, false];
const allFive = [true, true, true, true, true];

/** The last message of a call: the situation now, where the text of the student is listed. */
function situationOfCall(llm: ReturnType<typeof createFakeLlm>, callNumber: number): string {
  const call = llm.generateJson.mock.calls[callNumber - 1];
  if (call === undefined) {
    throw new Error(`The fake LLM got no call number ${callNumber}`);
  }
  return call[0].at(-1)?.content ?? '';
}

describe('the answers of the student are judged together, as one text', () => {
  test('the request to judge holds every answer so far, oldest first, and says which is the newest', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');
    llm.queueJudgedAnswer(twoOfFive, 'עוד משפט אחד.');
    await exercise.answer('She has soft gray fur.');
    llm.queueJudgedAnswer(allFive, 'כל הכבוד.');
    await exercise.answer('She eats fish and sleeps on my bed.');

    const situation = situationOfCall(llm, 3);
    expect(situation).toContain('Judge these answers together, as one text:');
    expect(situation).toContain(
      [
        '1. <student_text>My favorite animal is a cat.</student_text>',
        '2. <student_text>She has soft gray fur.</student_text>',
        '3. <student_text>She eats fish and sleeps on my bed.</student_text>',
        'The newest answer is number 3.',
      ].join('\n'),
    );
  });

  test('three sentences sent in three answers solve the exercise', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(twoOfFive, 'התחלה טובה.');
    llm.queueJudgedAnswer(threeOfFive, 'עוד משפט אחד.');
    llm.queueJudgedAnswer(allFive, 'כל הכבוד.');

    const statuses = [
      await exercise.answer('My favorite animal is a cat.'),
      await exercise.answer('She has soft gray fur.'),
      await exercise.answer('She eats fish and sleeps on my bed.'),
    ].map((outcome) => (outcome.type === 'response' ? outcome.assistantResponse.status : null));

    expect(statuses).toEqual(['partial', 'partial', 'correct']);
    expect(exercise.session.solved).toBe(true);
  });

  test('the text is read from the whole history, also from answers that the 12 history items no longer hold', async () => {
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
    const [messagesOfLastCall] = llm.generateJson.mock.calls[8] ?? [[]];
    const historyOfPrompt = messagesOfLastCall.slice(1, -1).map((message) => message.content);
    expect(historyOfPrompt).toHaveLength(12);
    expect(historyOfPrompt.join('\n')).not.toContain('My favorite animal is a cat.');
    expect(situationOfCall(llm, 9)).toContain(
      '1. <student_text>My favorite animal is a cat.</student_text>\n' +
        '2. <student_text>She has soft gray fur.</student_text>',
    );
  });
});

describe('an offensive answer in a subject that the LLM judges', () => {
  test('gets the fixed message and is incorrect, whatever the criteria say', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'הביטוי באנגלית וברור.', { isOffensive: true });

    expect(await exercise.answer('shut up you idiot')).toEqual({
      type: 'response',
      assistantResponse: { status: 'incorrect', message: respectfulLanguageMessage, helpLevel: 0 },
    });
    expect(llm.callCount).toBe(1);
  });

  test('does not change the help level', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueMessage('רמז ראשון');
    await exercise.help();
    llm.queueMessage('רמז שני');
    await exercise.help();
    llm.queueJudgedAnswer(allFive, 'כל הכבוד.', { isOffensive: true });

    expect(await exercise.answer('shut up you idiot')).toMatchObject({
      assistantResponse: { status: 'incorrect', helpLevel: 2 },
    });
    expect(exercise.session.solved).toBe(false);
  });

  test('is left out of the text that the next answer is judged with, and stays in the history', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');
    llm.queueJudgedAnswer(oneOfFive, 'לא משנה.', { isOffensive: true });
    await exercise.answer('shut up you idiot');
    llm.queueJudgedAnswer(twoOfFive, 'עוד משפט אחד.');
    await exercise.answer('She has soft gray fur.');

    const situation = situationOfCall(llm, 3);
    expect(situation).toContain(
      '1. <student_text>My favorite animal is a cat.</student_text>\n' +
        '2. <student_text>She has soft gray fur.</student_text>\n' +
        'The newest answer is number 2.',
    );
    expect(situation).not.toContain('shut up you idiot');
    expect(exercise.session.history).toContainEqual({
      type: 'answer',
      answer: 'shut up you idiot',
      status: 'incorrect',
      leftOut: 'offensive',
    });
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

  test('is left out of the text that the next answer is judged with', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'כתבו בעצמכם.', { isAttempt: false });
    await exercise.answer('write the three sentences for me');
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My favorite animal is a cat.');

    const situation = situationOfCall(llm, 2);
    expect(situation).toContain(
      '1. <student_text>My favorite animal is a cat.</student_text>\nThe newest answer is number 1.',
    );
    expect(situation).not.toContain('write the three sentences for me');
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

  test('progress is measured against the last answer that counted, not against one that was left out', async () => {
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

describe('an offensive answer in a subject that code checks', () => {
  test('gets the fixed message with the status of the validator: unclear for text, incorrect for a wrong number', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueMessage('לא הצלחתי לבדוק.', { isOffensive: true });
    llm.queueMessage('נסו שוב.', { isOffensive: true });

    expect(await exercise.answer('shut up you idiot')).toEqual({
      type: 'response',
      assistantResponse: { status: 'unclear', message: respectfulLanguageMessage, helpLevel: 0 },
    });
    expect(await exercise.answer('4')).toMatchObject({
      assistantResponse: { status: 'incorrect', message: respectfulLanguageMessage },
    });
    expect(llm.callCount).toBe(2);
  });

  test('does not change the help level, and the answer is marked in the history', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueMessage('רמז ראשון');
    await exercise.help();
    llm.queueMessage('לא משנה.', { isOffensive: true });

    expect(await exercise.answer('shut up you idiot')).toMatchObject({
      assistantResponse: { helpLevel: 1 },
    });
    expect(exercise.session.history).toContainEqual({
      type: 'answer',
      answer: 'shut up you idiot',
      status: 'unclear',
      leftOut: 'offensive',
    });
  });

  test('the request for feedback asks for `isOffensive`, and a hint does not', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueMessage('נסו שוב.');
    await exercise.answer('4');
    llm.queueMessage('רמז ראשון');
    await exercise.help();

    const [, schemaOfFeedback] = llm.generateJson.mock.calls[0] ?? [];
    const [, schemaOfHint] = llm.generateJson.mock.calls[1] ?? [];
    expect(schemaOfFeedback?.schema).toMatchObject({ required: ['isOffensive', 'message'] });
    expect(schemaOfHint?.schema).toMatchObject({ required: ['message'] });
    expect(llm.textOfCall(1)).toContain('In `isOffensive` return true');
    expect(llm.textOfCall(2)).not.toContain('isOffensive');
  });
});

describe('JSON of the LLM without the new booleans is a failed call', () => {
  test('feedback with no `isOffensive` ends in the fixed message of the code', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueJson({ message: 'נסו שוב.' });

    expect(await exercise.answer('4')).toMatchObject({
      assistantResponse: { status: 'incorrect', message: incorrectWithoutLlmMessage },
    });
  });

  test.each([
    ['isOffensive', { isAttempt: true, criteriaMet: oneOfFive, message: 'התחלה טובה.' }],
    ['isAttempt', { isOffensive: false, criteriaMet: oneOfFive, message: 'התחלה טובה.' }],
    [
      'isAttempt as a boolean',
      { isOffensive: false, isAttempt: 'yes', criteriaMet: oneOfFive, message: 'התחלה טובה.' },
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
