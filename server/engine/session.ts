import type { AnswerStatus } from '../../shared/api';

export const highestHelpLevel = 3;
export const sessionLimit = 500;

export interface AnswerInHistory {
  answer: string;
  status: AnswerStatus;
  /** Only when the LLM judged the answer: how many criteria the text of the student met with it. */
  criteriaMet?: number;
  /**
   * Set when the answer is no part of what the student wrote for the exercise: offensive text, or
   * text that is no attempt at the exercise (a request to the tutor, a question). Such an answer
   * stays in the history and is never judged with the others.
   */
  leftOut?: 'offensive' | 'notAnAttempt';
}

export type HistoryItem =
  | ({ type: 'answer' } & AnswerInHistory)
  | { type: 'help'; helpLevel: number }
  | { type: 'assistant'; message: string };

/**
 * One student in one exercise. The help level and the solved mark change only through the two
 * `record` functions, and those are called only when an action succeeded: a failed LLM call
 * leaves the session as it was.
 */
export class Session {
  private readonly historyItems: HistoryItem[] = [];
  private currentHelpLevel = 0;
  private isSolved = false;

  get history(): readonly HistoryItem[] {
    return this.historyItems;
  }

  get helpLevel(): number {
    return this.currentHelpLevel;
  }

  get solved(): boolean {
    return this.isSolved;
  }

  /** The level of the hint to ask for. The session itself changes only in `recordHelpClick`. */
  helpLevelAfterHelpClick(): number {
    return Math.min(this.currentHelpLevel + 1, highestHelpLevel);
  }

  recordHelpClick(assistantMessage: string): void {
    this.currentHelpLevel = this.helpLevelAfterHelpClick();
    this.historyItems.push(
      { type: 'help', helpLevel: this.currentHelpLevel },
      { type: 'assistant', message: assistantMessage },
    );
  }

  recordAnswer(
    answer: AnswerInHistory,
    { madeProgress }: { madeProgress: boolean },
    assistantMessage: string,
  ): void {
    if (answer.status === 'correct') {
      this.isSolved = true;
    }
    if (madeProgress || this.isSolved) {
      this.currentHelpLevel = 0;
    }
    this.historyItems.push(
      { type: 'answer', ...answer },
      { type: 'assistant', message: assistantMessage },
    );
  }
}

export interface Sessions {
  /** The session of this student in this exercise; a new one when there is none yet. */
  sessionOf(sessionId: string, exerciseId: string): Session;
}

/** A function and not a module-level `Map`: every application and every test has sessions of its own. */
export function createSessions(): Sessions {
  // A Map keeps the order of insertion, so its first key is the session that was created first.
  const sessions = new Map<string, Session>();

  return {
    sessionOf(sessionId, exerciseId) {
      // JSON keeps the two ids apart whatever characters they hold; a plain separator would not.
      const key = JSON.stringify([sessionId, exerciseId]);
      const existing = sessions.get(key);
      if (existing !== undefined) {
        return existing;
      }
      const oldestKey = sessions.keys().next().value;
      if (sessions.size >= sessionLimit && oldestKey !== undefined) {
        sessions.delete(oldestKey);
      }
      const session = new Session();
      sessions.set(key, session);
      return session;
    },
  };
}
