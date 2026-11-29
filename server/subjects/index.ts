import { englishSubject } from './english/subject';
import { mathSubject } from './math/subject';
import { scienceSubject } from './science/subject';
import type { Exercise, Subject } from './subject';

/**
 * An exercise that the LLM judges needs at least one criterion: with none, "every criterion is
 * met" is true for any answer. Throws at load, so the mistake fails the start and not a request.
 */
export function assertEveryJudgedExerciseHasCriteria(subjectsToCheck: Subject[]): void {
  for (const subject of subjectsToCheck) {
    if (subject.checkAnswer !== undefined) {
      continue;
    }
    for (const exercise of subject.exercises) {
      if (exercise.criteria === undefined || exercise.criteria.length === 0) {
        throw new Error(
          `The exercise ${exercise.id} has no criterion, and its subject ${subject.id} has no checkAnswer`,
        );
      }
    }
  }
}

export const subjects: Subject[] = [mathSubject, englishSubject, scienceSubject];

assertEveryJudgedExerciseHasCriteria(subjects);

export interface ExerciseWithSubject {
  subject: Subject;
  exercise: Exercise;
}

/** null when no exercise has this id. */
export function findExercise(exerciseId: string): ExerciseWithSubject | null {
  for (const subject of subjects) {
    const exercise = subject.exercises.find((candidate) => candidate.id === exerciseId);
    if (exercise !== undefined) {
      return { subject, exercise };
    }
  }
  return null;
}
