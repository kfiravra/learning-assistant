import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface TextRun {
  text: string;
  isMath: boolean;
}

// A term is a number, a number with x, or x alone, and round brackets may open before it and close after
// it. A math run is two terms or more joined by +, -, =, *, /, ×, ÷ or ·, and a term after an operator
// may carry a sign (x = -3). A bracket that opens right after a term joins with no operator: 3(x + 4).
// The minus sign − (U+2212) counts as - everywhere: a model often writes it, and `19 − 4 = 15` would
// otherwise be drawn from the right.
// A number alone is not a run, with or without brackets.
// The run may open with a sign only when no letter or digit stands right before it: in `ב-3 + 4` the
// hyphen belongs to the Hebrew word. A term never starts or ends inside a Latin word or a number.
const term = String.raw`(?:\d+(?:\.\d+)?x?|x)`;
const bracketedTerm = String.raw`(?:\(\s*[+\-−]?)*${term}(?:\s*\))*`;
const join = String.raw`(?:\s*[+\-−=*/×÷·]\s*[+\-−]?|(?=\())`;
const mathRunPattern = new RegExp(
  String.raw`(?:(?<![\p{L}\p{N}])[+\-−])?(?<![\w.])${bracketedTerm}(?:${join}${bracketedTerm})+(?!\w)`,
  'gu',
);

// The pattern cannot count brackets. A bracket at an edge of the match with no partner inside it belongs
// to the sentence around the run: in `(ראו 3 + 4)` the closing bracket closes the Hebrew remark, and
// inside a left-to-right run it would be drawn on the wrong side. Such a bracket is given back to the text.
function edgesWithoutUnpairedBrackets(match: string): { start: number; end: number } {
  let start = 0;
  let end = match.length;
  const countOf = (bracket: string) => match.slice(start, end).split(bracket).length - 1;
  while (match[end - 1] === ')' && countOf(')') > countOf('(')) {
    end -= 1;
    // The pattern took the spaces before the bracket with it.
    while (/\s/.test(match[end - 1])) {
      end -= 1;
    }
  }
  while (match[start] === '(' && countOf('(') > countOf(')')) {
    start += 1;
    while (/\s/.test(match[start])) {
      start += 1;
    }
  }
  return { start, end };
}

// A right-to-left paragraph draws `92 - 57` as `57 - 92`: the numbers keep their place in the line and
// the line runs from the right. So the text is split, and the template draws each math run left to right.
export function splitMathRuns(text: string): TextRun[] {
  const runs: TextRun[] = [];
  let endOfLastMathRun = 0;
  for (const match of text.matchAll(mathRunPattern)) {
    const edges = edgesWithoutUnpairedBrackets(match[0]);
    const startOfMathRun = match.index + edges.start;
    const endOfMathRun = match.index + edges.end;
    if (startOfMathRun > endOfLastMathRun) {
      runs.push({ text: text.slice(endOfLastMathRun, startOfMathRun), isMath: false });
    }
    runs.push({ text: text.slice(startOfMathRun, endOfMathRun), isMath: true });
    endOfLastMathRun = endOfMathRun;
  }
  if (endOfLastMathRun < text.length) {
    runs.push({ text: text.slice(endOfLastMathRun), isMath: false });
  }
  return runs;
}

// Every run sits in an element with no space around it: the spaces of the text are the only spaces.
// `$index` is the track because a run has no identity: a new text gives a new list of runs.
@Component({
  selector: 'app-text-with-math',
  template: `
    @for (run of runs(); track $index) {
      @if (run.isMath) {
        <span dir="ltr">{{ run.text }}</span>
      } @else {
        <span>{{ run.text }}</span>
      }
    }
  `,
  // The line breaks of an instruction or of a message are kept. A math run moves to the next line whole
  // instead of leaving `90 -` at the end of one line and `50` at the start of the next; a run longer than
  // the line still wraps inside its own box.
  styles: `
    :host {
      white-space: pre-wrap;
    }
    span[dir='ltr'] {
      display: inline-block;
      max-inline-size: 100%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextWithMath {
  readonly text = input.required<string>();
  protected readonly runs = computed(() => splitMathRuns(this.text()));
}
