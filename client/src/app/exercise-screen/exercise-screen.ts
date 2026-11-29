import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import type {
  AnswerStatus,
  AssistantResponse,
  ErrorCode,
  PublicExercise,
  StudentAction,
} from '../../../../shared/api';
import { ApiService, errorCodeOf } from '../api.service';
import { TextWithMath } from '../text-with-math';

// The server refuses a longer answer (section 6 of ARCHITECTURE.md); the textarea stops the student first.
// The constant is the client's own, because `shared/` holds types only.
const answerMaxLength = 1000;
// The highest help level (section 11): a hint shows its level out of this one.
const maxHelpLevel = 3;
// The one error code with a line of its own. Typed by the contract: a renamed code fails the build.
const assistantUnavailable: ErrorCode = 'assistant_unavailable';

// One line of the feed. The type describes the screen, not the contract: the server never sees it.
type FeedEntry =
  | { type: 'answer'; entryNumber: number; answer: string }
  | { type: 'helpRequest'; entryNumber: number }
  | {
      type: 'assistantMessage';
      entryNumber: number;
      message: string;
      status: AnswerStatus | null;
      helpLevel: number;
    };

@Component({
  selector: 'app-exercise-screen',
  imports: [FormsModule, RouterLink, TextWithMath],
  templateUrl: './exercise-screen.html',
  styleUrl: './exercise-screen.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExerciseScreen {
  private readonly api = inject(ApiService);

  // `:id` of the route, through the input binding of the router.
  readonly id = input.required<string>();

  // null until the list arrives. The contract has no route for one exercise, so the screen asks for all.
  private readonly exercises = signal<PublicExercise[] | null>(null);
  protected readonly hasFailed = signal(false);
  protected readonly isLoading = computed(() => this.exercises() === null && !this.hasFailed());
  protected readonly exercise = computed(() =>
    this.exercises()?.find((exercise) => exercise.id === this.id()),
  );

  // The state of one session. Each part is linked to `id`: the router keeps this component when only the
  // `:id` of the address changes (a jump in the browser history from one exercise to another), and the screen
  // must then start as a new one, not show the feed of the exercise it left.
  // A reload of the page is a new session: the session id lives in this screen only.
  private readonly sessionId = linkedSignal({
    source: this.id,
    computation: () => crypto.randomUUID(),
  });
  protected readonly feed = linkedSignal<string, FeedEntry[]>({
    source: this.id,
    computation: () => [],
  });
  protected readonly answer = linkedSignal({ source: this.id, computation: () => '' });
  protected readonly isAnswerEmpty = computed(() => this.answer().trim() === '');

  // True from a click to its response or its failure. Nothing can be sent meanwhile, and starting over
  // waits too: a response of the old session must not land in a new feed.
  protected readonly isPending = linkedSignal({ source: this.id, computation: () => false });
  // Which failure line stands by the input; null when the last action did not fail.
  protected readonly failure = linkedSignal<
    string,
    'assistantUnavailable' | 'requestFailed' | null
  >({ source: this.id, computation: () => null });
  // Derived from the feed, so starting over clears it with the feed.
  protected readonly isSolved = computed(() =>
    this.feed().some((entry) => entry.type === 'assistantMessage' && entry.status === 'correct'),
  );

  protected readonly answerMaxLength = answerMaxLength;
  protected readonly maxHelpLevel = maxHelpLevel;

  // Not shown by the template, so a plain field: it only gives each entry a number for `track`.
  private lastEntryNumber = 0;

  private readonly answerArea = viewChild<ElementRef<HTMLElement>>('answerArea');

  constructor() {
    this.api.getExercises().subscribe({
      next: (exercises) => this.exercises.set(exercises),
      error: () => this.hasFailed.set(true),
    });

    // After a new entry, the pending line or a failure line is drawn, the end of the screen comes into
    // view: the newest entry sits right above the input, so the student sees the message and the place to
    // answer it together. A screen where nothing happened yet stays where it is.
    afterRenderEffect({
      read: () => {
        const nothingHappenedYet =
          this.feed().length === 0 && !this.isPending() && this.failure() === null;
        if (nothingHappenedYet) {
          return;
        }
        this.answerArea()?.nativeElement.scrollIntoView({ block: 'nearest' });
      },
    });
  }

  protected checkAnswer(): void {
    if (this.isAnswerEmpty()) {
      return;
    }
    this.sendStudentAction({
      action: 'answer',
      sessionId: this.sessionId(),
      answer: this.answer().trim(),
    });
  }

  protected askForHelp(): void {
    this.sendStudentAction({ action: 'help', sessionId: this.sessionId() });
  }

  protected startOver(): void {
    this.sessionId.set(crypto.randomUUID());
    this.feed.set([]);
    this.answer.set('');
    this.failure.set(null);
  }

  private sendStudentAction(studentAction: StudentAction): void {
    this.isPending.set(true);
    this.failure.set(null);
    // A response can arrive after the screen moved to another exercise. It belongs to the session that sent
    // the action, so it is dropped: the new session has a feed and a pending state of its own.
    const belongsToSessionOfScreen = () => studentAction.sessionId === this.sessionId();
    this.api.sendStudentAction(this.id(), studentAction).subscribe({
      next: (assistantResponse) => {
        if (!belongsToSessionOfScreen()) {
          return;
        }
        this.addToFeed(studentAction, assistantResponse);
        // A help click leaves the text alone: the student may be in the middle of an answer.
        if (studentAction.action === 'answer') {
          this.answer.set('');
        }
        this.isPending.set(false);
      },
      // A failure adds nothing to the feed and keeps the text, so the student can send it again.
      error: (failedResponse: unknown) => {
        if (!belongsToSessionOfScreen()) {
          return;
        }
        this.failure.set(
          errorCodeOf(failedResponse) === assistantUnavailable
            ? 'assistantUnavailable'
            : 'requestFailed',
        );
        this.isPending.set(false);
      },
    });
  }

  // The student's entry and the assistant's entry arrive together, after the response.
  private addToFeed(studentAction: StudentAction, assistantResponse: AssistantResponse): void {
    const studentEntry = this.studentEntry(studentAction);
    const assistantEntry: FeedEntry = {
      type: 'assistantMessage',
      entryNumber: this.nextEntryNumber(),
      message: assistantResponse.message,
      status: assistantResponse.status,
      helpLevel: assistantResponse.helpLevel,
    };
    this.feed.update((feed) => [...feed, studentEntry, assistantEntry]);
  }

  private studentEntry(studentAction: StudentAction): FeedEntry {
    switch (studentAction.action) {
      case 'answer':
        return {
          type: 'answer',
          entryNumber: this.nextEntryNumber(),
          answer: studentAction.answer,
        };
      case 'help':
        return { type: 'helpRequest', entryNumber: this.nextEntryNumber() };
      default: {
        // A new student action in the contract fails the build here instead of falling through.
        const unknownStudentAction: never = studentAction;
        return unknownStudentAction;
      }
    }
  }

  private nextEntryNumber(): number {
    this.lastEntryNumber += 1;
    return this.lastEntryNumber;
  }
}
