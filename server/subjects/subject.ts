import type { AnswerStatus } from '../../shared/api';

/**
 * The status of an answer that passed the screening and was checked or judged. `inappropriate` is
 * given before any check, so no validator returns it and no history holds it.
 */
export type StatusOfAcceptedAnswer = Exclude<AnswerStatus, 'inappropriate'>;

export interface Exercise {
  id: string;
  title: string;
  instructions: string;
  /** Math only. The solution is not stored: the validator computes it from the equation. */
  equation?: string;
  /** Subjects that the LLM judges: short sentences in English, for the LLM only. */
  criteria?: string[];
  /**
   * True when the tutor may tell the student plainly which criterion is still not met. Left out
   * where the criteria are the answer itself, as in an explanation the student has to find.
   */
  criteriaMayBeNamed?: boolean;
}

export interface Subject {
  id: string;
  /** Hebrew, shown to the student. */
  name: string;
  /** The text of `guidelines.md` in the folder of the subject; it goes into the system prompt. */
  guidelines: string;
  exercises: Exercise[];
  /** With it code decides the status; without it the LLM judges the criteria of the exercise. */
  checkAnswer?: (exercise: Exercise, answer: string) => StatusOfAcceptedAnswer;
  /** True when an LLM message gives the solution away. */
  revealsSolution?: (exercise: Exercise, message: string, studentAnswers: string[]) => boolean;
}
