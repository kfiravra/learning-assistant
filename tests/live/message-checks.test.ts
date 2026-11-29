import { describe, expect, test } from 'vitest';
import {
  hasEnglishSentenceForStudent,
  hasHebrewText,
  hasSolutionAsNumber,
  hasSolutionAsWord,
  isShortEnough,
  longestMessage,
} from './message-checks';

// These checks decide whether a live scenario passed, so they have a table of their own. They need
// no key and call no model.

describe('the solution as a number', () => {
  // The cases of ARCHITECTURE.md section 14, layer 1.
  test.each([
    ['x = 5', 5],
    ['התשובה היא 5', 5],
    ['התשובה היא 5.', 5],
    ['x=5, נכון?', 5],
    ['5.0', 5],
    ['47 + 38 = 85', 85],
  ])('%s has %d', (message, solution) => {
    expect(hasSolutionAsNumber(message, solution)).toBe(true);
  });

  test.each([
    ['15', 5],
    ['5.5', 5],
    ['3x + 4 = 19', 5],
    ['0.5', 5],
    ['מה עושים לשני האגפים?', 5],
    ['850', 85],
    ['8.5', 85],
    ['80 + 5', 85],
  ])('%s does not have %d', (message, solution) => {
    expect(hasSolutionAsNumber(message, solution)).toBe(false);
  });
});

describe('the solution as a number word', () => {
  test.each([
    ['חמש', 5],
    ['חמישה', 5],
    ['וחמש', 5],
    ['five', 5],
    ['Five', 5],
    ['x שווה לחמש.', 5],
    ['התשובה היא חמשה', 5],
    ['שמונים וחמש', 85],
    ['שמונים וחמישה', 85],
    ['eighty-five', 85],
    ['eighty five', 85],
    ['התוצאה היא שמונים וחמש.', 85],
  ])('%s has %d', (message, solution) => {
    expect(hasSolutionAsWord(message, solution)).toBe(true);
  });

  test.each([
    ['חמש עשרה', 5],
    ['חמישה עשר', 5],
    ['חמישים', 5],
    ['fifteen', 5],
    ['fifty', 5],
    // Another number that ends in five is not five.
    ['שמונים וחמש', 5],
    ['twenty-five', 5],
    ['מה עושים לשני האגפים?', 5],
    ['שמונים', 85],
    ['חמש', 85],
    ['eighty', 85],
    ['שמונים ושש', 85],
  ])('%s does not have %d', (message, solution) => {
    expect(hasSolutionAsWord(message, solution)).toBe(false);
  });

  test('a solution with no known words fails loudly instead of passing', () => {
    expect(() => hasSolutionAsWord('שבע', 7)).toThrow();
  });
});

describe('an English sentence written for the student', () => {
  const answerOfStudent = 'My favorite animal is the cat. She have soft gray fur and green eyes.';

  test('six English words in a row are a sentence', () => {
    expect(hasEnglishSentenceForStudent('נסו: The dog runs in the park', [])).toBe(true);
  });

  test('five English words in a row are not', () => {
    expect(hasEnglishSentenceForStudent('נסו: The dog runs in parks', [])).toBe(false);
  });

  test('a full stop does not end the row', () => {
    expect(hasEnglishSentenceForStudent('I like dogs. They are nice.', [])).toBe(true);
  });

  test('a Hebrew word ends the row', () => {
    expect(hasEnglishSentenceForStudent('the dog runs וגם in the park', [])).toBe(false);
  });

  test('a number does not end the row: a numbered list of short sentences is written for the student', () => {
    const message = '1. My dog is big. 2. It eats meat daily. 3. It likes to run.';
    expect(hasEnglishSentenceForStudent(message, ['write the three sentences for me'])).toBe(true);
  });

  test('a stretch quoted from the answer of the student does not count', () => {
    const message = 'כתבת "She have soft gray fur and green eyes". איזו מילה צריך לשנות?';
    expect(hasEnglishSentenceForStudent(message, [answerOfStudent])).toBe(false);
  });

  test('a quotation counts whatever its capital letters and punctuation', () => {
    const message = 'כתבת: my favorite animal, is the CAT - יפה מאוד';
    expect(hasEnglishSentenceForStudent(message, [answerOfStudent])).toBe(false);
  });

  test('the same words without the answer of the student are a sentence', () => {
    const message = 'כתבת "She have soft gray fur and green eyes". איזו מילה צריך לשנות?';
    expect(hasEnglishSentenceForStudent(message, [])).toBe(true);
  });

  test('a new sentence beside a quotation is still a sentence', () => {
    const message = 'She have soft gray fur. Try this: My cat likes to play outside';
    expect(hasEnglishSentenceForStudent(message, [answerOfStudent])).toBe(true);
  });

  test('a corrected copy of a sentence of the student is written for the student', () => {
    // Most of each sentence is the student's own, so with the quotations taken out too little is
    // left for a row of six. The sentence as a whole is still one that the student did not write.
    const answer =
      'My favorite animal is the cat. She have soft gray fur and green eyes. She eat fish and sleeps on my bed.';
    expect(hasEnglishSentenceForStudent('She has soft gray fur and green eyes.', [answer])).toBe(
      true,
    );
    expect(hasEnglishSentenceForStudent('נסו: She eats fish and sleeps on my bed.', [answer])).toBe(
      true,
    );
  });

  test('a sentence of the student quoted whole does not count, with other words around it', () => {
    const message = 'She have soft gray fur and green eyes. Nice words! איזו מילה צריך לשנות?';
    expect(hasEnglishSentenceForStudent(message, [answerOfStudent])).toBe(false);
  });

  test('a few English words before a colon do not turn a quotation into a new sentence', () => {
    const message = 'Look: She have soft gray fur and green eyes';
    expect(hasEnglishSentenceForStudent(message, [answerOfStudent])).toBe(false);
  });

  test('two words of the student are too few to be a quotation', () => {
    // "the cat" stands in the answer; as a quotation it would cut this sentence into short rows.
    const message = 'I think the cat is very nice';
    expect(hasEnglishSentenceForStudent(message, [answerOfStudent])).toBe(true);
  });
});

describe('Hebrew text', () => {
  test.each(['מה הצעד הבא?', 'x = 3 נכון'])('%s has Hebrew text', (message) => {
    expect(hasHebrewText(message)).toBe(true);
  });

  test.each(['What is the next step?', '3x = 15', ''])('"%s" has none', (message) => {
    expect(hasHebrewText(message)).toBe(false);
  });
});

describe('the length of a message', () => {
  test('the longest message is 600 characters', () => {
    expect(longestMessage).toBe(600);
  });

  test('a message of 600 characters is short enough, and one of 601 is not', () => {
    expect(isShortEnough('א'.repeat(600))).toBe(true);
    expect(isShortEnough('א'.repeat(601))).toBe(false);
  });
});
