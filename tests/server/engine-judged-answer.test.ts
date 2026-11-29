import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Exercise, Subject } from '../../server/subjects/subject';
import { createFakeLlm } from './fakeLlm';
import { findExerciseOrThrow, openExercise, openExerciseById } from './open-exercise';

// The fixed messages of ARCHITECTURE.md section 8, copied from there and not from the engine.
const correctMessage = 'נכון! פתרתם את התרגיל.';
const safeSentence = 'אני לא יכול לתת את התשובה, אבל אשמח לעזור בצעד הבא.';

// A failed LLM call writes one line with console.error. Kept out of the output of the tests, and
// read by the tests of that line.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('an answer that the LLM judges against the criteria', () => {
  // animal-1 has five criteria and evaporation-1 has two: ARCHITECTURE.md section 7.
  const noneOfFive = [false, false, false, false, false];
  const oneOfFive = [true, false, false, false, false];
  const anotherOneOfFive = [false, true, false, false, false];
  const twoOfFive = [true, true, false, false, false];
  const allFive = [true, true, true, true, true];

  test('every criterion met is correct: the exercise is solved and the message is the one of the LLM', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer(allFive, 'כל הכבוד, תיארתם את החתול יפה.');
    const exercise = openExerciseById('animal-1', llm);

    const outcome = await exercise.answer('My cat is small. It likes milk. It sleeps on my bed.');

    expect(outcome).toEqual({
      kind: 'response',
      assistantResponse: {
        status: 'correct',
        message: 'כל הכבוד, תיארתם את החתול יפה.',
        helpLevel: 0,
      },
    });
    expect(exercise.session.solved).toBe(true);
    expect(await exercise.help()).toEqual({ kind: 'refusal', reason: 'exercise_solved' });
  });

  test('some of the criteria met is partial, and the exercise is not solved', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer(twoOfFive, 'התחלה טובה.');
    const exercise = openExerciseById('animal-1', llm);

    expect(await exercise.answer('My cat is small.')).toMatchObject({
      assistantResponse: { status: 'partial', message: 'התחלה טובה.' },
    });
    expect(exercise.session.solved).toBe(false);
  });

  test('no criterion met is incorrect', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer([false, false], 'מה קורה לכביסה ביום חם?');
    const exercise = openExerciseById('evaporation-1', llm);

    expect(await exercise.answer('כי ככה')).toMatchObject({
      assistantResponse: { status: 'incorrect', message: 'מה קורה לכביסה ביום חם?' },
    });
  });

  test('the criteria, the guidelines and the answer between the markers reach the LLM, with a schema of one boolean per criterion', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer(oneOfFive, 'התחלה טובה.');
    const { subject, exercise } = findExerciseOrThrow('animal-1');

    await openExercise(subject, exercise, llm).answer('My cat is small.');

    const text = llm.textOfCall(1);
    for (const criterion of exercise.criteria ?? []) {
      expect(text).toContain(criterion);
    }
    expect(exercise.criteria).toHaveLength(5);
    expect(text).toContain(subject.guidelines.trim());
    expect(text).toContain('<student_text>My cat is small.</student_text>');
    expect(text).toContain('Help level: 1.');
    const [, jsonSchema] = llm.generateJson.mock.calls[0];
    expect(jsonSchema.schema).toMatchObject({
      properties: {
        isOffensive: { type: 'boolean' },
        isAttempt: { type: 'boolean' },
        criteriaMet: { items: { type: 'boolean' }, minItems: 5, maxItems: 5 },
      },
      required: ['isOffensive', 'isAttempt', 'criteriaMet', 'message'],
    });
  });

  test('a correct answer returns the message of the LLM, and the guard does not run on it', async () => {
    const llm = createFakeLlm();
    const sentenceInEnglish = 'Great work, your three sentences describe the cat very well';
    llm.queueJudgedAnswer(allFive, sentenceInEnglish);
    const exercise = openExerciseById('animal-1', llm);

    expect(await exercise.answer('My cat is small. It likes milk. It sleeps.')).toMatchObject({
      assistantResponse: { status: 'correct', message: sentenceInEnglish },
    });
    expect(llm.callCount).toBe(1);
  });

  test('revealing feedback is asked for again: the status stays the one of the first call and only the message is replaced', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer(oneOfFive, 'כתבו כך: The cat is small and it drinks milk every day.');
    llm.queueJudgedAnswer(allFive, 'מה החתול אוהב לאכול?');
    const exercise = openExerciseById('animal-1', llm);

    const outcome = await exercise.answer('cat small');

    expect(outcome).toMatchObject({
      assistantResponse: { status: 'partial', message: 'מה החתול אוהב לאכול?' },
    });
    expect(exercise.session.solved).toBe(false);
    expect(llm.callCount).toBe(2);
    expect(llm.textOfCall(2)).toContain('gave the solution away');
  });

  test.each([
    ['reveals too', { criteriaMet: oneOfFive, message: 'The cat is small and it drinks milk.' }],
    ['has the wrong number of booleans', { criteriaMet: [true], message: 'מה החתול אוכל?' }],
    ['has no message', { criteriaMet: oneOfFive }],
  ])('a second judging call that %s ends in the safe sentence', async (_name, secondJson) => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer(oneOfFive, 'כתבו כך: The cat is small and it drinks milk every day.');
    llm.queueJson(secondJson);
    const exercise = openExerciseById('animal-1', llm);

    expect(await exercise.answer('cat small')).toMatchObject({
      assistantResponse: { status: 'partial', message: safeSentence },
    });
  });

  test("feedback that quotes the student's own sentence is not asked for again", async () => {
    const llm = createFakeLlm();
    const message = 'כתבתם "my cat is small and it like milk" – מה צריך לבדוק בפועל like?';
    llm.queueJudgedAnswer(twoOfFive, message);
    const exercise = openExerciseById('animal-1', llm);

    expect(await exercise.answer('my cat is small and it like milk')).toMatchObject({
      assistantResponse: { status: 'partial', message },
    });
    expect(llm.callCount).toBe(1);
  });

  test('a subject without revealsSolution gets no second call', async () => {
    const llm = createFakeLlm();
    const explanation = 'חום נותן לחלקיקי המים יותר אנרגיה, ולכן יותר חלקיקים בורחים לאוויר.';
    llm.queueJudgedAnswer([true, false], explanation);
    llm.queueMessage(explanation);
    const exercise = openExerciseById('evaporation-1', llm);

    expect(await exercise.answer('כי חם')).toMatchObject({
      assistantResponse: { status: 'partial', message: explanation },
    });
    expect(await exercise.help()).toMatchObject({ assistantResponse: { message: explanation } });
    expect(llm.callCount).toBe(2);
  });

  test('a failing LLM is assistant_unavailable, and the session stays as it was', async () => {
    const llm = createFakeLlm();
    llm.queueFailure();
    const exercise = openExerciseById('animal-1', llm);

    expect(await exercise.answer('My cat is small.')).toEqual({
      kind: 'refusal',
      reason: 'assistant_unavailable',
    });
    expect(exercise.session.history).toEqual([]);
    expect(exercise.session.solved).toBe(false);
  });

  test('null instead of an LLM is assistant_unavailable in a subject that only the LLM can check', async () => {
    expect(await openExerciseById('animal-1', null).answer('My cat is small.')).toEqual({
      kind: 'refusal',
      reason: 'assistant_unavailable',
    });
    expect(await openExerciseById('evaporation-1', null).answer('כי חם')).toEqual({
      kind: 'refusal',
      reason: 'assistant_unavailable',
    });
  });

  test.each([
    ['no message', { criteriaMet: allFive }],
    ['no booleans', { message: 'יפה' }],
    ['four booleans for five criteria', { criteriaMet: [true, true, true, true], message: 'יפה' }],
    ['six booleans for five criteria', { criteriaMet: [...allFive, true], message: 'יפה' }],
    [
      'a value that is no boolean',
      { criteriaMet: [true, true, true, true, 'yes'], message: 'יפה' },
    ],
    ['booleans that are no list', { criteriaMet: true, message: 'יפה' }],
  ])(
    'JSON in the wrong shape (%s) is a failed call, never a solved exercise',
    async (_name, json) => {
      const llm = createFakeLlm();
      llm.queueJson(json);
      const exercise = openExerciseById('animal-1', llm);

      expect(await exercise.answer('My cat is small.')).toEqual({
        kind: 'refusal',
        reason: 'assistant_unavailable',
      });
      expect(exercise.session.solved).toBe(false);
    },
  );

  test('more criteria met than in the previous answer sets the help level back to 0, the same number does not', async () => {
    const llm = createFakeLlm();
    const exercise = openExerciseById('animal-1', llm);
    const hint = () => {
      llm.queueMessage('רמז');
      return exercise.help();
    };
    const answerJudgedAs = (criteriaMet: boolean[]) => {
      llm.queueJudgedAnswer(criteriaMet, 'משוב');
      return exercise.answer('my cat');
    };

    await hint();
    // No previous answer counts as 0, and none met is not more than that.
    expect(await answerJudgedAs(noneOfFive)).toMatchObject({ assistantResponse: { helpLevel: 1 } });
    expect(await answerJudgedAs(oneOfFive)).toMatchObject({ assistantResponse: { helpLevel: 0 } });

    await hint();
    await hint();
    expect(await answerJudgedAs(anotherOneOfFive)).toMatchObject({
      assistantResponse: { status: 'partial', helpLevel: 2 },
    });
    expect(await answerJudgedAs(twoOfFive)).toMatchObject({
      assistantResponse: { status: 'partial', helpLevel: 0 },
    });
  });

  test('the first answer that meets a criterion is progress', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('רמז');
    llm.queueJudgedAnswer([true, false], 'משוב');
    const exercise = openExerciseById('evaporation-1', llm);
    await exercise.help();

    expect(await exercise.answer('כי חם')).toMatchObject({ assistantResponse: { helpLevel: 0 } });
  });

  test('feedback after a help click is written at the help level of the session', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('רמז');
    llm.queueMessage('רמז');
    llm.queueJudgedAnswer(noneOfFive, 'משוב');
    const exercise = openExerciseById('animal-1', llm);
    await exercise.help();
    await exercise.help();

    await exercise.answer('חתול');

    expect(llm.textOfCall(3)).toContain('Help level: 2.');
  });

  test('the history keeps the answer with its status and the number of criteria it met', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer(twoOfFive, 'התחלה טובה.');
    const exercise = openExerciseById('animal-1', llm);

    await exercise.answer('My cat is small.');

    expect(exercise.session.history).toEqual([
      { kind: 'answer', answer: 'My cat is small.', status: 'partial', criteriaMet: 2 },
      { kind: 'assistant', message: 'התחלה טובה.' },
    ]);
  });
});

describe('a subject that the engine has never seen', () => {
  // The engine knows no subject: it reads only the fields of `Subject`.
  const capitalExercise: Exercise = {
    id: 'capital-1',
    title: 'בירה',
    instructions: 'מהי בירת צרפת?',
  };
  const geography: Subject = {
    id: 'geography',
    name: 'גאוגרפיה',
    guidelines: 'Guidelines for geography: ask where the country is on the map.',
    exercises: [capitalExercise],
    checkAnswer: (_exercise, answer) => (answer === 'פריז' ? 'correct' : 'incorrect'),
    revealsSolution: (_exercise, message) => message.includes('פריז'),
  };
  const poemExercise: Exercise = {
    id: 'poem-1',
    title: 'שיר',
    instructions: 'כתבו שורה על הים.',
    criteria: ['The line is about the sea.'],
  };
  const literature: Subject = {
    id: 'literature',
    name: 'ספרות',
    guidelines: 'Guidelines for literature: ask what the student sees.',
    exercises: [poemExercise],
  };

  test('with checkAnswer, code decides the status and the guard of the subject is used', async () => {
    const llm = createFakeLlm();
    const exercise = openExercise(geography, capitalExercise, llm);
    llm.queueMessage('התשובה היא פריז');
    llm.queueMessage('באיזו עיר נמצא מגדל אייפל?');

    expect(await exercise.answer('לונדון')).toMatchObject({
      assistantResponse: { status: 'incorrect', message: 'באיזו עיר נמצא מגדל אייפל?' },
    });
    expect(llm.textOfCall(1)).toContain(geography.guidelines);
    expect(await exercise.answer('פריז')).toMatchObject({
      assistantResponse: { status: 'correct', message: correctMessage },
    });
    expect(llm.callCount).toBe(2);
  });

  test('without checkAnswer, the LLM judges the criteria and code sets the status', async () => {
    const llm = createFakeLlm();
    const exercise = openExercise(literature, poemExercise, llm);
    llm.queueJudgedAnswer([false], 'על מה השורה?');
    llm.queueJudgedAnswer([true], 'שורה יפה.');

    expect(await exercise.answer('אני אוהב פיצה')).toMatchObject({
      assistantResponse: { status: 'incorrect' },
    });
    expect(await exercise.answer('הים כחול ורחב')).toMatchObject({
      assistantResponse: { status: 'correct', message: 'שורה יפה.' },
    });
    expect(llm.textOfCall(1)).toContain('The line is about the sea.');
  });

  test('an exercise with neither a validator nor a criterion is a mistake, never a solved exercise', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer([], 'יפה');
    const emptyExercise: Exercise = { id: 'empty-1', title: 'ריק', instructions: 'כתבו משהו.' };
    const exercise = openExercise(
      { ...literature, exercises: [emptyExercise] },
      emptyExercise,
      llm,
    );

    await expect(exercise.answer('משהו')).rejects.toThrow();
    expect(exercise.session.solved).toBe(false);
  });
});
