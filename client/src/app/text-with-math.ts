import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface TextRun {
  text: string;
  isMath: boolean;
}

// A term is a number, a number with x, or x alone. A math run is two terms or more joined by +, - or =,
// and a term after an operator may carry a sign (x = -3). A number alone is not a run.
// The run may open with a sign only when no letter or digit stands right before it: in `ב-3 + 4` the
// hyphen belongs to the Hebrew word. A term never starts or ends inside a Latin word or a number.
const term = String.raw`(?:\d+(?:\.\d+)?x?|x)`;
const mathRunPattern = new RegExp(
  String.raw`(?:(?<![\p{L}\p{N}])[+-])?(?<![\w.])${term}(?:\s*[+\-=]\s*[+-]?${term})+(?!\w)`,
  'gu',
);

// A right-to-left paragraph draws `92 - 57` as `57 - 92`: the numbers keep their place in the line and
// the line runs from the right. So the text is split, and the template draws each math run left to right.
export function splitMathRuns(text: string): TextRun[] {
  const runs: TextRun[] = [];
  let endOfLastMathRun = 0;
  for (const match of text.matchAll(mathRunPattern)) {
    if (match.index > endOfLastMathRun) {
      runs.push({ text: text.slice(endOfLastMathRun, match.index), isMath: false });
    }
    runs.push({ text: match[0], isMath: true });
    endOfLastMathRun = match.index + match[0].length;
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
