import { describe, expect, test } from 'vitest';
import { splitMathRuns } from '../../client/src/app/math-runs';

// The one piece of the client that is pure code: which parts of a text are math, so the screen can
// draw them left to right inside Hebrew. It stands here because `npm test` runs this folder.

/** A text with its math runs in square brackets, as a reader would mark them. */
function withMathRunsMarked(text: string): string {
  return splitMathRuns(text)
    .map((run) => (run.isMath ? `[${run.text}]` : run.text))
    .join('');
}

describe('the math runs of a text', () => {
  test.each([
    ['פתרו את המשוואה: 3x + 4 = 19', 'פתרו את המשוואה: [3x + 4 = 19]'],
    ['חשבו: 92 - 57', 'חשבו: [92 - 57]'],
    ['3(x + 4) = 27', '[3(x + 4) = 27]'],
    ['x = -3', '[x = -3]'],
    // The hyphen belongs to the Hebrew word, and a bracket with no partner to the sentence.
    ['ב-3 + 4 יש חיבור', 'ב-[3 + 4] יש חיבור'],
    ['(ראו 3 + 4)', '(ראו [3 + 4])'],
    // The minus sign − (U+2212).
    ['מה יוצא מ־19 − 4 = 15?', 'מה יוצא מ־[19 − 4 = 15]?'],
    ['הביטוי 40−5', 'הביטוי [40−5]'],
    ['x = −3', '[x = −3]'],
  ])('%s', (text, marked) => {
    expect(withMathRunsMarked(text)).toBe(marked);
  });

  test.each(['רמז 1 מתוך 3', 'חלקו ב־3', 'כדי לבטל את +4, החסירו 4', 'מה הצעד הבא שלכם?', '19'])(
    '"%s" has no math run: a number alone is not one',
    (text) => {
      expect(withMathRunsMarked(text)).toBe(text);
    },
  );

  describe('a colon as a division sign', () => {
    test.each([
      // A space on both sides of the colon, or on neither.
      ['חלקו: 15 : 3', 'חלקו: [15 : 3]'],
      ['כתבו 15:3', 'כתבו [15:3]'],
      ['x = 15 : 3', '[x = 15 : 3]'],
      ['x = 15:3', '[x = 15:3]'],
      ['15 : 3 = 5', '[15 : 3 = 5]'],
    ])('%s', (text, marked) => {
      expect(withMathRunsMarked(text)).toBe(marked);
    });

    test.each([
      // A colon with a space after it only ends a label; the run starts after it.
      ['שאלה 2: 5 + 3', 'שאלה 2: [5 + 3]'],
      ['תרגיל 1: 3x + 4 = 19', 'תרגיל 1: [3x + 4 = 19]'],
      ['3x = 15: נכון', '[3x = 15]: נכון'],
      ['שלב 2: 15', 'שלב 2: 15'],
      // A space before the colon only is no division either.
      ['שלב 2 :5', 'שלב 2 :5'],
    ])('%s: the colon joins nothing', (text, marked) => {
      expect(withMathRunsMarked(text)).toBe(marked);
    });
  });

  test('the runs of a text, put together again, are the text', () => {
    const text = 'שאלה 2: חשבו 15 : 3, ואז 3x + 4 = 19 (ראו 40−5).';

    expect(
      splitMathRuns(text)
        .map((run) => run.text)
        .join(''),
    ).toBe(text);
  });
});
