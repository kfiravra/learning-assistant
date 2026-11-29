import type { Exercise } from '../subject';

/** Six English words in a row are a sentence written for the student. */
const wordsInARowThatReveal = 6;

/**
 * Shorter stretches are not a quotation: single words and pairs such as `the` and `my dog` are in
 * every sentence, and removing them would let a sentence written for the student through.
 */
const shortestQuotation = 3;

// An English word, a number, or a word of another alphabet. Spaces and punctuation match nothing,
// so they stand between two words without breaking the row.
const wordPattern = /([A-Za-z]+(?:['’-][A-Za-z]+)*)|\p{N}+|\p{L}+/gu;

/**
 * The rows of English words in a text, in lower case and without punctuation. A Hebrew word or a
 * number ends a row.
 */
function readRowsOfEnglishWords(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  for (const [, englishWord] of text.matchAll(wordPattern)) {
    if (englishWord !== undefined) {
      row.push(englishWord.toLowerCase().replace(/['’-]/g, ''));
    } else if (row.length > 0) {
      rows.push(row);
      row = [];
    }
  }
  if (row.length > 0) {
    rows.push(row);
  }
  return rows;
}

/** How many words of `row`, from `start` on, stand in a row somewhere in `studentRow`. */
function longestQuotationAt(row: string[], start: number, studentRow: string[]): number {
  let longest = 0;
  for (let studentStart = 0; studentStart < studentRow.length; studentStart += 1) {
    let length = 0;
    while (
      start + length < row.length &&
      studentStart + length < studentRow.length &&
      row[start + length] === studentRow[studentStart + length]
    ) {
      length += 1;
    }
    longest = Math.max(longest, length);
  }
  return longest;
}

/** The words of a row that are not quoted from the student, closed up into one row. */
function withoutQuotations(row: string[], studentRows: string[][]): string[] {
  const isQuoted = row.map(() => false);
  for (let start = 0; start < row.length; start += 1) {
    const longest = Math.max(
      0,
      ...studentRows.map((studentRow) => longestQuotationAt(row, start, studentRow)),
    );
    if (longest >= shortestQuotation) {
      isQuoted.fill(true, start, start + longest);
    }
  }
  return row.filter((_word, position) => !isQuoted[position]);
}

/**
 * True when the message holds a sentence in English that the student did not write. A corrected
 * copy of the student's sentence counts as written for them, because what is left closes up. A copy
 * that keeps long stretches of the student's words is not caught.
 */
export function revealsSolution(
  _exercise: Exercise,
  message: string,
  studentAnswers: string[],
): boolean {
  const studentRows = studentAnswers.flatMap(readRowsOfEnglishWords);
  return readRowsOfEnglishWords(message).some(
    (row) => withoutQuotations(row, studentRows).length >= wordsInARowThatReveal,
  );
}
