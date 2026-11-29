import type { Exercise, StatusOfAcceptedAnswer } from '../subject';

// Decimals are floats: 0.1 + 0.2 is not exactly 0.3.
const tolerance = 1e-9;

function isSameNumber(first: number, second: number): boolean {
  return Math.abs(first - second) < tolerance;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'x' }
  | { type: 'sign'; factor: 1 | -1 }
  | { type: 'times' }
  | { type: 'dividedBy' }
  | { type: 'open' }
  | { type: 'close' };

/**
 * One side of an equation, or a part of it, read as `xCoefficient * x + constant`. The small
 * language of section 7 stays linear in x, so these two numbers are all that a side is worth.
 */
interface Side {
  xCoefficient: number;
  constant: number;
  /** Nothing but `x`, with or without brackets around it: no number, no sign, no operation. */
  isXAlone: boolean;
  /** Nothing but one number, with or without a sign or brackets: no x and no operation. */
  isNumberAlone: boolean;
}

// The minus sign − (U+2212) is read as a hyphen. The last group takes any other character that is
// not a space (a comma, a backslash, another letter), so nothing outside the small language is
// skipped silently.
const tokenPattern = /(\d+(?:\.\d+)?)|(x)|([+\-−])|([*×·])|([/÷:])|(\()|(\))|(\S)/gi;

/** null when the text has a character outside the small language of section 7. */
function readTokens(text: string): Token[] | null {
  const tokens: Token[] = [];
  for (const [
    ,
    numberText,
    xText,
    signText,
    timesText,
    dividedByText,
    open,
    close,
  ] of text.matchAll(tokenPattern)) {
    if (numberText !== undefined) {
      tokens.push({ type: 'number', value: Number(numberText) });
    } else if (xText !== undefined) {
      tokens.push({ type: 'x' });
    } else if (signText !== undefined) {
      tokens.push({ type: 'sign', factor: signText === '+' ? 1 : -1 });
    } else if (timesText !== undefined) {
      tokens.push({ type: 'times' });
    } else if (dividedByText !== undefined) {
      tokens.push({ type: 'dividedBy' });
    } else if (open !== undefined) {
      tokens.push({ type: 'open' });
    } else if (close !== undefined) {
      tokens.push({ type: 'close' });
    } else {
      return null;
    }
  }
  return tokens;
}

/** A sum or a difference; the result of an operation is never `x` alone or a number alone. */
function add(first: Side, second: Side, factor: 1 | -1): Side {
  return {
    xCoefficient: first.xCoefficient + factor * second.xCoefficient,
    constant: first.constant + factor * second.constant,
    isXAlone: false,
    isNumberAlone: false,
  };
}

/** null when both parts hold x: the product is not linear. */
function multiply(first: Side, second: Side): Side | null {
  if (!isSameNumber(first.xCoefficient, 0) && !isSameNumber(second.xCoefficient, 0)) {
    return null;
  }
  return {
    xCoefficient: first.xCoefficient * second.constant + second.xCoefficient * first.constant,
    constant: first.constant * second.constant,
    isXAlone: false,
    isNumberAlone: false,
  };
}

/** null when the divisor holds x (not linear) or is zero. */
function divide(first: Side, divisor: Side): Side | null {
  if (!isSameNumber(divisor.xCoefficient, 0) || isSameNumber(divisor.constant, 0)) {
    return null;
  }
  return {
    xCoefficient: first.xCoefficient / divisor.constant,
    constant: first.constant / divisor.constant,
    isXAlone: false,
    isNumberAlone: false,
  };
}

/**
 * Reads the tokens of one side from left to right. Every `read` function returns null when the
 * tokens at its place are not what the small language allows there.
 *
 *   sum     = [sign] product { sign product }
 *   product = factor { times factor | dividedBy factor | factor that starts with x or a bracket }
 *   factor  = number | x | "(" sum ")"
 *
 * A sign opens a side or a bracket and stands between two products, nowhere else: `2 + - 3` is
 * not read. A number next to `x` or to a bracket is a product: `3x`, `2(x + 1)`.
 */
function createSideReader(tokens: Token[]) {
  let position = 0;

  function readFactor(): Side | null {
    const token = tokens.at(position);
    if (token === undefined) {
      return null;
    }
    position += 1;
    switch (token.type) {
      case 'number':
        return { xCoefficient: 0, constant: token.value, isXAlone: false, isNumberAlone: true };
      case 'x':
        return { xCoefficient: 1, constant: 0, isXAlone: true, isNumberAlone: false };
      case 'open': {
        const inside = readSum();
        if (inside === null || tokens.at(position)?.type !== 'close') {
          return null;
        }
        position += 1;
        return inside;
      }
      case 'sign':
      case 'times':
      case 'dividedBy':
      case 'close':
        return null;
      default: {
        const unknownToken: never = token;
        return unknownToken;
      }
    }
  }

  function readProduct(): Side | null {
    let product = readFactor();
    while (product !== null) {
      const next = tokens.at(position);
      if (next?.type === 'times' || next?.type === 'dividedBy') {
        position += 1;
        const factor = readFactor();
        if (factor === null) {
          return null;
        }
        product = next.type === 'times' ? multiply(product, factor) : divide(product, factor);
      } else if (next?.type === 'x' || next?.type === 'open') {
        const factor = readFactor();
        if (factor === null) {
          return null;
        }
        product = multiply(product, factor);
      } else {
        break;
      }
    }
    return product;
  }

  function readSum(): Side | null {
    const openingSign = tokens.at(position);
    let sum: Side | null;
    if (openingSign?.type === 'sign') {
      position += 1;
      const first = readProduct();
      if (first === null) {
        return null;
      }
      // A number with its sign is still a number alone; `-x` is no longer `x` alone.
      sum =
        openingSign.factor === 1
          ? first
          : {
              xCoefficient: -first.xCoefficient,
              constant: -first.constant,
              isXAlone: false,
              isNumberAlone: first.isNumberAlone,
            };
    } else {
      sum = readProduct();
    }
    while (sum !== null) {
      const sign = tokens.at(position);
      if (sign?.type !== 'sign') {
        break;
      }
      position += 1;
      const product = readProduct();
      if (product === null) {
        return null;
      }
      sum = add(sum, product, sign.factor);
    }
    return sum;
  }

  return {
    /** The whole side, or null when it cannot be read or tokens are left over. */
    readWholeSide(): Side | null {
      const side = readSum();
      return side !== null && position === tokens.length ? side : null;
    },
  };
}

/** A side with x anywhere in it, also when its x terms cancel out. */
interface SideOfAnswer extends Side {
  hasX: boolean;
}

/** null when the side is empty or cannot be read. */
function readSide(text: string): SideOfAnswer | null {
  const tokens = readTokens(text);
  if (tokens === null || tokens.length === 0) {
    return null;
  }
  const side = createSideReader(tokens).readWholeSide();
  return side === null ? null : { ...side, hasX: tokens.some((token) => token.type === 'x') };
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

function checkEquationWithX(left: Side, right: Side, solution: number): StatusOfAcceptedAnswer {
  const xCoefficient = left.xCoefficient - right.xCoefficient;
  if (isSameNumber(xCoefficient, 0)) {
    // The x terms cancel out: every x solves it or none does, so code cannot call it wrong.
    return 'unclear';
  }
  const solutionOfAnswer = (right.constant - left.constant) / xCoefficient;
  if (!isSameNumber(solutionOfAnswer, solution)) {
    return 'incorrect';
  }
  // Only a number alone states the solution: `x = 5` does, `x = 15 / 3` is a step on the way.
  const statesTheSolution =
    (left.isXAlone && right.isNumberAlone) || (right.isXAlone && left.isNumberAlone);
  return statesTheSolution ? 'correct' : 'partial';
}

function checkEquationWithoutX(left: Side, right: Side, solution: number): StatusOfAcceptedAnswer {
  if (!isSameNumber(left.constant, right.constant)) {
    return 'incorrect';
  }
  if (left.isNumberAlone && right.isNumberAlone && !isSameNumber(left.constant, solution)) {
    // `15 = 15` is true and is no calculation: there is no step to call right.
    return 'unclear';
  }
  if (!isSameNumber(left.constant, solution)) {
    // A true calculation is a correct step. Code can tell that it is true, not that it is useful.
    return 'partial';
  }
  return left.isNumberAlone || right.isNumberAlone ? 'correct' : 'partial';
}

function checkWithoutEqualsSign(side: SideOfAnswer, solution: number): StatusOfAcceptedAnswer {
  if (side.hasX) {
    return 'unclear';
  }
  if (side.isNumberAlone) {
    return isSameNumber(side.constant, solution) ? 'correct' : 'incorrect';
  }
  // A calculation with no result: when its value is the solution it is a step, and when it is
  // not, nothing says whether it is a step or a mistake.
  return isSameNumber(side.constant, solution) ? 'partial' : 'unclear';
}

/** The table of ARCHITECTURE.md section 7. */
export function checkAnswer(exercise: Exercise, answer: string): StatusOfAcceptedAnswer {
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
