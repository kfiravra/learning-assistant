import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { splitMathRuns } from './math-runs';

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
