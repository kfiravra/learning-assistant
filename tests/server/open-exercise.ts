import { handleAction } from '../../server/engine/engine';
import type { Llm } from '../../server/engine/llm';
import { createSessions } from '../../server/engine/session';
import { findExercise } from '../../server/subjects/index';
import type { Exercise, Subject } from '../../server/subjects/subject';

// What the tests of the engine share: a student who opens an exercise and sends actions to it. For
// the tests only, like `fakeLlm.ts`.

/** One student in one exercise, with sessions of its own. */
export function openExercise(subject: Subject, exercise: Exercise, llm: Llm | null) {
  const sessions = createSessions();
  const sessionId = 'student-1';
  return {
    session: sessions.sessionOf(sessionId, exercise.id),
    answer: (answer: string) =>
      handleAction({
        subject,
        exercise,
        sessions,
        llm,
        action: { action: 'answer', sessionId, answer },
      }),
    help: () =>
      handleAction({ subject, exercise, sessions, llm, action: { action: 'help', sessionId } }),
  };
}

export function findExerciseOrThrow(exerciseId: string) {
  const found = findExercise(exerciseId);
  if (found === null) {
    throw new Error(`No exercise ${exerciseId}`);
  }
  return found;
}

export function openExerciseById(exerciseId: string, llm: Llm | null) {
  const { subject, exercise } = findExerciseOrThrow(exerciseId);
  return openExercise(subject, exercise, llm);
}
