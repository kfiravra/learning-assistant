import type { AnswerStatus } from '../../../shared/api';
import type { Exercise } from '../subject';

// Decimals are floats: 0.1 + 0.2 is not exactly 0.3.
const tolerance = 1e-9;

function isSameNumber(first: number, second: number): boolean {
  return Math.abs(first - second) < tolerance;
}

type Token = { kind: 'number'; value: number } | { kind: 'x' } | { kind: 'sign'; factor: 1 | -1 };

/** One side of an equation, read as `xCoefficient * x + constant`. */
interface Side {
  xCoefficient: number;
  constant: number;
  termCount: number;
  hasX: boolean;
  /** The whole side is `x`: no number next to it, no minus before it. */
  isXAlone: boolean;
}

// The last group takes any other character that is not a space (a bracket, `/`, a comma, another
// letter), so nothing outside the small language is skipped silently.
const tokenPattern = /(\d+(?:\.\d+)?)|(x)|([+-])|(\S)/gi;

/** null when the text has a character outside the small language of section 7. */
function readTokens(text: string): Token[] | null {
  const tokens: Token[] = [];
  for (const [, numberText, xText, signText] of text.matchAll(tokenPattern)) {
    if (numberText !== undefined) {
      tokens.push({ kind: 'number', value: Number(numberText) });
    } else if (xText !== undefined) {
      tokens.push({ kind: 'x' });
    } else if (signText !== undefined) {
      tokens.push({ kind: 'sign', factor: signText === '-' ? -1 : 1 });
    } else {
      return null;
    }
  }
  return tokens;
}

/** A side is a sum of terms: a number, `x`, or a number next to `x`. null when it cannot be read. */
function readSide(text: string): Side | null {
  const tokens = readTokens(text);
  if (tokens === null || tokens.length === 0) {
    return null;
  }
  const side: Side = { xCoefficient: 0, constant: 0, termCount: 0, hasX: false, isXAlone: false };
  let position = 0;
  while (position < tokens.length) {
    let factor = 1;
    const first = tokens[position];
    if (first.kind === 'sign') {
      factor = first.factor;
      position += 1;
    } else if (side.termCount > 0) {
      // Only the first term of a side may come without a sign.
      return null;
    }
    const term = tokens.at(position);
    if (term === undefined || term.kind === 'sign') {
      return null;
    }
    position += 1;
    if (term.kind === 'x') {
      side.xCoefficient += factor;
      side.hasX = true;
      side.isXAlone = factor === 1;
    } else if (tokens.at(position)?.kind === 'x') {
      side.xCoefficient += factor * term.value;
      side.hasX = true;
      position += 1;
    } else {
      side.constant += factor * term.value;
    }
    side.termCount += 1;
  }
  side.isXAlone = side.isXAlone && side.termCount === 1;
  return side;
}

/** The solution is computed at every use and never stored. */
function solutionOf(exercise: Exercise): number {
  if (exercise.equation === undefined) {
    throw new Error(`The exercise ${exercise.id} has no equation`);
  }
  const sides = exercise.equation.split('=').map(readSide);
  const [left, right] = sides;
  if (sides.length !== 2 || left === null || right === null) {
    throw new Error(`The equation of the exercise ${exercise.id} cannot be read`);
  }
  const xCoefficient = left.xCoefficient - right.xCoefficient;
  if (isSameNumber(xCoefficient, 0)) {
    throw new Error(`The equation of the exercise ${exercise.id} has no single solution`);
  }
  return (right.constant - left.constant) / xCoefficient;
}

function isNumberAlone(side: Side): boolean {
  return side.termCount === 1 && !side.hasX;
}

function checkEquationWithX(left: Side, right: Side, solution: number): AnswerStatus {
  const xCoefficient = left.xCoefficient - right.xCoefficient;
  if (isSameNumber(xCoefficient, 0)) {
    // The x terms cancel out: every x solves it or none does, so code cannot call it wrong.
    return 'unclear';
  }
  const solutionOfAnswer = (right.constant - left.constant) / xCoefficient;
  if (!isSameNumber(solutionOfAnswer, solution)) {
    return 'incorrect';
  }
  const statesTheSolution =
    (left.isXAlone && isNumberAlone(right)) || (right.isXAlone && isNumberAlone(left));
  return statesTheSolution ? 'correct' : 'partial';
}

function checkEquationWithoutX(left: Side, right: Side, solution: number): AnswerStatus {
  if (!isSameNumber(left.constant, right.constant)) {
    return 'incorrect';
  }
  if (!isSameNumber(left.constant, solution)) {
    // True, and not the solution: a step that code cannot follow is not a wrong one.
    return 'unclear';
  }
  return isNumberAlone(left) || isNumberAlone(right) ? 'correct' : 'partial';
}

function checkWithoutEqualsSign(side: Side, solution: number): AnswerStatus {
  if (side.hasX) {
    return 'unclear';
  }
  if (isNumberAlone(side)) {
    return isSameNumber(side.constant, solution) ? 'correct' : 'incorrect';
  }
  return isSameNumber(side.constant, solution) ? 'partial' : 'unclear';
}

/** The table of ARCHITECTURE.md section 7. */
export function checkAnswer(exercise: Exercise, answer: string): AnswerStatus {
  const solution = solutionOf(exercise);
  const sides = answer.split('=').map(readSide);
  const [left, right] = sides;
  if (sides.length > 2 || left === null || right === null) {
    return 'unclear';
  }
  if (right === undefined) {
    return checkWithoutEqualsSign(left, solution);
  }
  return left.hasX || right.hasX
    ? checkEquationWithX(left, right, solution)
    : checkEquationWithoutX(left, right, solution);
}

// A number as a whole token: 15 and 5.5 are other numbers than 5, and the dot that ends a sentence is no decimal.
const numberInMessagePattern = /\d+(?:\.\d+)?/g;

/**
 * True when the message contains the solution as a number on its own. The sign is ignored: for a
 * solution of -5 a message cannot say 5 without giving it away. A number written in words is not caught.
 */
export function revealsSolution(exercise: Exercise, message: string): boolean {
  const solution = Math.abs(solutionOf(exercise));
  const numbers = message.match(numberInMessagePattern) ?? [];
  return numbers.some((numberText) => isSameNumber(Number(numberText), solution));
}
