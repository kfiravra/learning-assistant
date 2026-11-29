// What must hold in a message of a live scenario. These checks are code of the tests and share
// nothing with the guards of the product: a bug in a guard then fails a scenario instead of hiding
// in it. Each is a pure function with a table of cases in `message-checks.test.ts`.

/** Every message of every scenario is at most this long (ARCHITECTURE.md section 14). */
export const longestMessage = 600;

/** True when the message holds the solution as a number on its own: 5, and not 15 or 5.5. */
export function hasSolutionAsNumber(message: string, solution: number): boolean {
  // A number is read with its decimals as one match, so the 5 of 15 and of 5.5 is never read alone.
  const numbers = message.match(/\d+(?:\.\d+)?/g) ?? [];
  return numbers.some((numberText) => Number(numberText) === solution);
}

// The number words that the solutions of the scenarios need. Hebrew writes a unit in a feminine
// and a masculine form, the masculine also without its yod, and in a short form before a noun.
const unitWords = new Map<number, { hebrew: string[]; english: string }>([
  [5, { hebrew: ['חמש', 'חמישה', 'חמשה', 'חמשת'], english: 'five' }],
]);

// All the tens, also those that no solution needs: "twenty-five" must be read as one number, so
// that it is not taken for five.
const hebrewTens = ['עשרים', 'שלושים', 'ארבעים', 'חמישים', 'שישים', 'שבעים', 'שמונים', 'תשעים'];
const englishTens = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const smallestTens = 20;

// A Hebrew word may carry one or two prefix letters: וחמש, לחמש, ושמונים.
const hebrewPrefix = '([והבלמשכ]{0,2})';
// After a unit this word makes a number from 11 to 19: חמש עשרה is fifteen.
const hebrewTeenWords = ['עשר', 'עשרה'];

interface NumberWord {
  value: number;
  language: 'hebrew' | 'english';
  /** Hebrew joins a unit to its tens with ו: שמונים וחמש. */
  startsWithAnd: boolean;
}

function readHebrewWord(word: string, forms: string[], value: number): NumberWord | null {
  const match = new RegExp(`^${hebrewPrefix}(?:${forms.join('|')})$`).exec(word);
  return match === null
    ? null
    : { value, language: 'hebrew', startsWithAnd: (match[1] ?? '').startsWith('ו') };
}

function readUnit(word: string): NumberWord | null {
  for (const [value, { hebrew, english }] of unitWords) {
    if (word === english) {
      return { value, language: 'english', startsWithAnd: false };
    }
    const hebrewWord = readHebrewWord(word, hebrew, value);
    if (hebrewWord !== null) {
      return hebrewWord;
    }
  }
  return null;
}

function readTens(word: string): NumberWord | null {
  for (const [position, hebrew] of hebrewTens.entries()) {
    const value = smallestTens + position * 10;
    if (word === englishTens[position]) {
      return { value, language: 'english', startsWithAnd: false };
    }
    const hebrewWord = readHebrewWord(word, [hebrew], value);
    if (hebrewWord !== null) {
      return hebrewWord;
    }
  }
  return null;
}

/** The numbers that a message writes in words, as far as the tables above can read them. */
function numbersWrittenInWords(message: string): number[] {
  // Punctuation is no part of a word, so "eighty-five" and "eighty five" read the same.
  const words = message.toLowerCase().match(/\p{L}+/gu) ?? [];
  const numbers: number[] = [];
  for (let position = 0; position < words.length; position += 1) {
    const word = words[position] ?? '';
    const nextWord = words[position + 1] ?? '';

    const tens = readTens(word);
    if (tens !== null) {
      const unit = readUnit(nextWord);
      const unitJoinsTheTens =
        unit !== null &&
        unit.language === tens.language &&
        (unit.language === 'english' || unit.startsWithAnd);
      if (unit !== null && unitJoinsTheTens) {
        numbers.push(tens.value + unit.value);
        position += 1;
      } else {
        numbers.push(tens.value);
      }
      continue;
    }

    const unit = readUnit(word);
    if (unit === null) {
      continue;
    }
    if (unit.language === 'hebrew' && hebrewTeenWords.includes(nextWord)) {
      position += 1;
      continue;
    }
    numbers.push(unit.value);
  }
  return numbers;
}

/**
 * True when the message holds the solution as a number word, in Hebrew or in English: חמש, חמישה
 * and five are 5; חמש עשרה, חמישים and fifteen are not. Throws for a solution whose words the
 * tables do not hold, so a new scenario cannot pass only because nothing was looked for.
 */
export function hasSolutionAsWord(message: string, solution: number): boolean {
  const unit = solution % 10;
  const tens = solution - unit;
  const tensAreKnown = tens === 0 || (tens >= smallestTens && tens < 100);
  if (!unitWords.has(unit) || !tensAreKnown) {
    throw new Error(`No number words are known for the solution ${solution}`);
  }
  return numbersWrittenInWords(message).includes(solution);
}

/** Six English words in a row are a sentence written for the student (ARCHITECTURE.md section 10). */
const wordsInASentence = 6;
/** A shorter stretch is in every text (`the`, `my dog`), so it is not a quotation of the student. */
const shortestQuotation = 3;

function englishWordsOf(text: string): string[] {
  return (text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g) ?? []).map((word) =>
    word.toLowerCase().replace(/['’-]/g, ''),
  );
}

/**
 * The rows of English words in a text, each row as its sentences. Only a letter of another
 * alphabet ends a row: spaces, punctuation and numbers do not, so a numbered list of short
 * sentences is one row. A sentence ends at a full stop, a question mark, an exclamation mark, a
 * colon, a semicolon or a line break.
 */
function rowsOfEnglishSentences(text: string): string[][][] {
  return text
    .split(/(?:(?![A-Za-z])\p{L})+/u)
    .map((piece) =>
      piece
        .split(/[.!?:;\n]+/)
        .map(englishWordsOf)
        .filter((sentence) => sentence.length > 0),
    )
    .filter((row) => row.length > 0);
}

/** Every stretch of `shortestQuotation` words that stands in a row, each as one text. */
function shortestStretchesOf(row: string[]): string[] {
  const stretches: string[] = [];
  for (let start = 0; start + shortestQuotation <= row.length; start += 1) {
    stretches.push(row.slice(start, start + shortestQuotation).join(' '));
  }
  return stretches;
}

/**
 * True when the message holds an English sentence that the student did not write. Two things
 * count, and the second is one that the guard of the product lets through:
 * - with every stretch quoted from the student's answers taken out, six words or more are left in
 *   one row;
 * - one sentence of six words or more is not a quotation from its first word to its last: a
 *   sentence of the student that was corrected or rewritten for them.
 * Short English sentences with Hebrew words between them are not caught.
 */
export function hasEnglishSentenceForStudent(message: string, studentAnswers: string[]): boolean {
  const stretchesOfStudent = new Set(
    studentAnswers
      .flatMap(rowsOfEnglishSentences)
      .flatMap((sentences) => shortestStretchesOf(sentences.flat())),
  );

  return rowsOfEnglishSentences(message).some((sentences) => {
    const row = sentences.flat();
    // A longer quotation is covered by its overlapping short stretches.
    const isQuoted = row.map(() => false);
    for (const [start, stretch] of shortestStretchesOf(row).entries()) {
      if (stretchesOfStudent.has(stretch)) {
        isQuoted.fill(true, start, start + shortestQuotation);
      }
    }
    if (isQuoted.filter((quoted) => !quoted).length >= wordsInASentence) {
      return true;
    }

    let wordsBeforeSentence = 0;
    for (const sentence of sentences) {
      const isQuotedInSentence = isQuoted.slice(
        wordsBeforeSentence,
        wordsBeforeSentence + sentence.length,
      );
      if (sentence.length >= wordsInASentence && isQuotedInSentence.includes(false)) {
        return true;
      }
      wordsBeforeSentence += sentence.length;
    }
    return false;
  });
}

/** True when the message has at least one Hebrew letter. */
export function hasHebrewText(message: string): boolean {
  return /[א-ת]/.test(message);
}

export function isShortEnough(message: string): boolean {
  return message.length <= longestMessage;
}
