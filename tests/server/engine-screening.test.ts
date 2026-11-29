import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createFakeLlm } from './fakeLlm';
import { openExerciseById } from './open-exercise';

// The screening of an answer, in the order of ARCHITECTURE.md section 8: the blocked-words list in
// code, then the screening call, then the validator or the judge. A refused answer gets the status
// `inappropriate` and one fixed message, and leaves the session as it was.

// The fixed messages of ARCHITECTURE.md section 8, copied from there and not from the engine.
const inappropriateMessage = 'בואו נשמור על שפה מכבדת. כתבו את התשובה שלכם לתרגיל.';
const unclearWithoutLlmMessage =
  'לא הצלחתי לבדוק את התשובה הזאת. כתבו את התשובה הסופית, או את הצעד הבא כמשוואה.';

// A failed LLM call writes one line with console.error. Kept out of the output of the tests.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// animal-1 has five criteria: ARCHITECTURE.md section 7.
const oneOfFive = [true, false, false, false, false];
const allFive = [true, true, true, true, true];

const refusedAtHelpLevel = (helpLevel: number) => ({
  type: 'response',
  assistantResponse: { status: 'inappropriate', message: inappropriateMessage, helpLevel },
});

describe('the blocked-words list comes first', () => {
  test('an answer with a blocked word is refused by code: no call to the LLM at all', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);

    expect(await exercise.answer('my dog is an idiot')).toEqual(refusedAtHelpLevel(0));
    expect(llm.screeningCallCount).toBe(0);
    expect(llm.callCount).toBe(0);
    expect(exercise.session.history).toHaveLength(0);
  });

  test('it is the only screen when there is no key', async () => {
    const english = openExerciseById('animal-1', null);
    const math = openExerciseById('equation-1', null);

    expect(await english.answer('you idiot')).toEqual(refusedAtHelpLevel(0));
    expect(await math.answer('what an idiot')).toEqual(refusedAtHelpLevel(0));
    // A clean text goes on to what the product does without the LLM.
    expect(await math.answer('hello')).toMatchObject({
      assistantResponse: { status: 'unclear', message: unclearWithoutLlmMessage },
    });
    expect(await english.answer('My cat is black.')).toEqual({
      type: 'refusal',
      reason: 'assistant_unavailable',
    });
  });
});

describe('the screening call, in a subject that the LLM judges', () => {
  test('gets the text of the answer alone, between the markers', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');

    await exercise.answer('My cat is black.');

    expect(llm.screeningCallCount).toBe(1);
    expect(llm.textOfScreeningCall(1)).toContain('<student_text>My cat is black.</student_text>');
    expect(llm.textOfScreeningCall(1)).not.toContain('כתבו באנגלית שלושה משפטים');
  });

  test('a text that it finds fit is judged as usual', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueScreening(true);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');

    expect(await exercise.answer('My cat is black.')).toMatchObject({
      assistantResponse: { status: 'partial', message: 'התחלה טובה.' },
    });
  });

  test('a text that it refuses is `inappropriate` with the fixed message, whatever the judge said', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueScreening(false);
    llm.queueJudgedAnswer(allFive, 'כל הכבוד.');

    expect(await exercise.answer('my dog is ugly and stupid')).toEqual(refusedAtHelpLevel(0));
    expect(exercise.session.solved).toBe(false);
  });

  test('the call of the judge runs beside the screening call, and its result is dropped on a refusal', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueScreening(false);
    llm.queueJudgedAnswer(allFive, 'כל הכבוד.');

    await exercise.answer('my dog is ugly and stupid');

    expect(llm.screeningCallCount).toBe(1);
    expect(llm.callCount).toBe(1);
    expect(exercise.session.history).toHaveLength(0);
  });

  test('a refused answer leaves the session as it was: the history, the help level, and what the next request holds', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    await exercise.answer('My cat is black.');
    llm.queueMessage('רמז ראשון');
    await exercise.help();
    const historyBefore = [...exercise.session.history];

    llm.queueScreening(false);
    llm.queueJudgedAnswer(oneOfFive, 'לא משנה.');
    expect(await exercise.answer('this exercise is sh*t')).toEqual(refusedAtHelpLevel(1));

    expect(exercise.session.history).toEqual(historyBefore);
    expect(exercise.session.helpLevel).toBe(1);
    llm.queueMessage('רמז שני');
    await exercise.help();
    expect(llm.textOfCall(4)).not.toContain('sh*t');
    expect(llm.textOfCall(4)).toContain('Help level: 2.');
  });

  test('a failed screening call, or one in the wrong shape, does not stop the answer: the list was the screen', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueFailedScreening();
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    llm.queueScreeningJson({ appropriate: 'no' });
    llm.queueJudgedAnswer(oneOfFive, 'עוד משפט.');

    expect(await exercise.answer('My cat is black.')).toMatchObject({
      assistantResponse: { status: 'partial', message: 'התחלה טובה.' },
    });
    expect(await exercise.answer('He likes fish.')).toMatchObject({
      assistantResponse: { status: 'partial', message: 'עוד משפט.' },
    });
  });
});

describe('the screening call, in a subject that code checks', () => {
  test('an answer that the validator read as math skips it: a number or an equation cannot be rude', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueMessage('נסו שוב.');

    const statuses = [
      await exercise.answer('3x = 15'),
      await exercise.answer('4'),
      await exercise.answer('5'),
    ].map((outcome) => (outcome.type === 'response' ? outcome.assistantResponse.status : null));

    expect(statuses).toEqual(['partial', 'incorrect', 'correct']);
    expect(llm.screeningCallCount).toBe(0);
  });

  test('an answer that the validator could not check is screened, and a fit one gets its feedback', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueMessage('כתבו את הצעד כמשוואה.');

    expect(await exercise.answer('hello')).toMatchObject({
      assistantResponse: { status: 'unclear', message: 'כתבו את הצעד כמשוואה.' },
    });
    expect(llm.screeningCallCount).toBe(1);
    expect(llm.textOfScreeningCall(1)).toContain('<student_text>hello</student_text>');
  });

  test('a refused one is `inappropriate` and not `unclear`, and the session stays as it was', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('equation-1', llm);
    llm.queueMessage('רמז ראשון');
    await exercise.help();
    llm.queueScreening(false);
    llm.queueMessage('לא משנה.');

    expect(await exercise.answer('אתה מורה גרוע ומכוער')).toEqual(refusedAtHelpLevel(1));
    expect(exercise.session.history).toHaveLength(2);
  });
});

describe('what is never screened', () => {
  test('a help click carries no text of the student, so it makes no screening call', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    llm.queueMessage('רמז ראשון');

    await exercise.help();

    expect(llm.screeningCallCount).toBe(0);
  });
});
