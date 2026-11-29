import { describe, expect, test } from 'vitest';
import { revealsSolution as englishRevealsSolution } from '../../server/subjects/english/guard';
import { revealsSolution as mathRevealsSolution } from '../../server/subjects/math/validator';
import {
  assertEveryJudgedExerciseHasCriteria,
  findExercise,
  subjects,
} from '../../server/subjects/index';
import type { Exercise, Subject } from '../../server/subjects/subject';

function mathExercise(equation: string): Exercise {
  return { id: 'a-math-exercise', title: 'תרגיל', instructions: 'פתרו', equation };
}

describe('the math guard', () => {
  // The solution of 3x + 4 = 19 is 5, worked out by hand.
  test.each([
    'x = 5',
    'התשובה היא 5',
    'התשובה היא 5.',
    '5.0',
    'נסו להציב 5 במשוואה',
    '(5)',
    'x=5!',
  ])('3x + 4 = 19: the message "%s" reveals the solution', (message) => {
    expect(mathRevealsSolution(mathExercise('3x + 4 = 19'), message)).toBe(true);
  });

  test.each([
    '15',
    '5.5',
    '0.5',
    '50',
    '3x + 4 = 19',
    'מה תעשו לשני האגפים כדי להישאר רק עם x?',
    '',
  ])('3x + 4 = 19: the message "%s" does not reveal the solution', (message) => {
    expect(mathRevealsSolution(mathExercise('3x + 4 = 19'), message)).toBe(false);
  });

  test('x = 47 + 38: 85 reveals the solution', () => {
    expect(mathRevealsSolution(mathExercise('x = 47 + 38'), 'התוצאה היא 85')).toBe(true);
  });

  test.each(['47 + 38', '185', '8.5', 'פרקו את 47 לעשרות ואחדות'])(
    'x = 47 + 38: the message "%s" does not reveal the solution',
    (message) => {
      expect(mathRevealsSolution(mathExercise('x = 47 + 38'), message)).toBe(false);
    },
  );

  test('the sign is ignored: a solution of -5 is revealed by 5 and by -5', () => {
    expect(mathRevealsSolution(mathExercise('x + 7 = 2'), 'התשובה היא -5')).toBe(true);
    expect(mathRevealsSolution(mathExercise('x + 7 = 2'), 'מינוס 5')).toBe(true);
  });

  test('a decimal solution is revealed in any way of writing the same value', () => {
    expect(mathRevealsSolution(mathExercise('2x = 1'), 'x = 0.50')).toBe(true);
    expect(mathRevealsSolution(mathExercise('2x = 1'), 'x = 5')).toBe(false);
  });
});

describe('the English guard', () => {
  const exercise: Exercise = {
    id: 'an-english-exercise',
    title: 'תרגיל',
    instructions: 'כתבו באנגלית',
    criteria: ['written in English'],
  };

  test('six English words in a row reveal', () => {
    expect(englishRevealsSolution(exercise, 'The dog runs in the park', [])).toBe(true);
  });

  test('five English words in a row do not reveal', () => {
    expect(englishRevealsSolution(exercise, 'אפשר לכתוב: The dog runs very fast', [])).toBe(false);
  });

  test('six English words with a Hebrew word in the middle do not reveal', () => {
    expect(englishRevealsSolution(exercise, 'The dog runs וגם in the park', [])).toBe(false);
  });

  test('a number in the middle breaks the row like a Hebrew word', () => {
    expect(englishRevealsSolution(exercise, 'The dog runs 3 in the park', [])).toBe(false);
  });

  test('spaces, line breaks and punctuation do not break the row', () => {
    expect(englishRevealsSolution(exercise, 'Good job.\nNow: "add, one more" detail!', [])).toBe(
      true,
    );
  });

  test('a word with an apostrophe or a hyphen is one word', () => {
    expect(englishRevealsSolution(exercise, "It's a well-known dog's name", [])).toBe(false);
    expect(englishRevealsSolution(exercise, 'It’s a well-known dog’s name', [])).toBe(false);
  });

  test("a quotation of the student's own sentence of eight words does not reveal", () => {
    const studentAnswers = ['my cat is small and it likes milk'];
    const message = 'כתבתם: "My cat is small and it likes milk." מה עוד אפשר לספר על החתול?';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(false);
  });

  test('a quotation is found in an earlier answer too, without case and punctuation', () => {
    const studentAnswers = ['My cat is small, and it likes milk!', 'it sleep all day'];
    const message = 'במשפט MY CAT IS SMALL AND IT LIKES MILK הכול מובן.';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(false);
  });

  test('a new sentence of eight words reveals, also when the student has answers', () => {
    const studentAnswers = ['my cat is small and it likes milk'];
    const message = 'אפשר לכתוב: The horse lives on a big green farm';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(true);
  });

  test("the student's sentence handed back corrected reveals", () => {
    const studentAnswers = ['my dog big and brown he eat meat'];
    const message = 'My dog is big and brown and he eats meat';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(true);
  });

  test('two words of the student are not a quotation: they are in every sentence', () => {
    const studentAnswers = ['my dog eat meat'];
    const message = 'My dog likes to eat bones';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(true);
  });

  test('what is left around a quotation closes up into one row', () => {
    const studentAnswers = ['my cat is small'];
    const message = 'You can say my cat is small and very cute';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(true);
  });

  test('five new words around a quotation do not reveal', () => {
    const studentAnswers = ['my cat is small'];
    const message = 'You wrote my cat is small very well indeed';

    expect(englishRevealsSolution(exercise, message, studentAnswers)).toBe(false);
  });

  test('a message in Hebrew only does not reveal', () => {
    expect(englishRevealsSolution(exercise, 'מה החיה אוכלת? נסו להוסיף משפט.', [])).toBe(false);
  });
});

describe('the content of the subjects', () => {
  const exercisesWithSubject = subjects.flatMap((subject) =>
    subject.exercises.map((exercise) => ({ subject, exercise, id: exercise.id })),
  );

  // Worked out by hand, never by the validator: an exercise that is added needs its row here.
  const solutionByHand = new Map([
    ['equation-1', '5'],
    ['addition-1', '85'],
    ['subtraction-1', '35'],
  ]);

  test('there are five exercises and every exercise id is unique', () => {
    const ids = exercisesWithSubject.map(({ id }) => id);

    expect(ids).toHaveLength(5);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test.each(exercisesWithSubject)(
    '$id does not give its solution away in its own instructions',
    ({ subject, exercise }) => {
      expect(subject.revealsSolution?.(exercise, exercise.instructions, []) ?? false).toBe(false);
    },
  );

  test.each(exercisesWithSubject.filter(({ subject }) => subject.checkAnswer !== undefined))(
    '$id, which code checks, is solved by a number alone',
    ({ subject, exercise }) => {
      const solution = solutionByHand.get(exercise.id);

      expect(solution).toBeDefined();
      expect(subject.checkAnswer?.(exercise, solution ?? '')).toBe('correct');
      expect(subject.revealsSolution?.(exercise, `x = ${solution}`, [])).toBe(true);
    },
  );

  test.each(exercisesWithSubject)(
    '$id is found by its id, with its subject',
    ({ subject, exercise }) => {
      expect(findExercise(exercise.id)).toEqual({ subject, exercise });
    },
  );

  test('an unknown exercise id finds nothing', () => {
    expect(findExercise('no-such-exercise')).toBeNull();
  });

  test('every subject has guidelines, read from its own folder', () => {
    for (const subject of subjects) {
      expect(subject.guidelines).toContain(`# Guidelines for`);
    }
    expect(new Set(subjects.map((subject) => subject.guidelines)).size).toBe(subjects.length);
  });

  test('an exercise with no criterion in a subject that the LLM judges fails at load', () => {
    const judgedSubject: Subject = {
      id: 'history',
      name: 'היסטוריה',
      guidelines: '',
      exercises: [{ id: 'no-criteria', title: 'תרגיל', instructions: 'הסבירו', criteria: [] }],
    };

    expect(() => assertEveryJudgedExerciseHasCriteria([judgedSubject])).toThrow();
    expect(() => assertEveryJudgedExerciseHasCriteria(subjects)).not.toThrow();
  });
});
