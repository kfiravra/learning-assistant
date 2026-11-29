import type { AnswerStatus, AssistantResponse, ErrorCode, StudentAction } from '../../shared/api';
import type { Exercise, Subject } from '../subjects/subject';
import type { Llm } from './llm';
import {
  buildFeedbackRequest,
  buildHintRequest,
  buildJudgingRequest,
  withLineAfterRevealingMessage,
} from './prompt';
import type { ExerciseInSession, LlmRequest } from './prompt';
import type { AnswerInHistory, Session, Sessions } from './session';

/** The fixed messages, in one place. The student reads them, so they are in Hebrew. */
export const fixedMessages = {
  correct: 'נכון! פתרתם את התרגיל.',
  partial: 'צעד נכון. המשיכו.',
  incorrectWithoutLlm: 'לא נכון. נסו שוב, או בקשו רמז.',
  unclearWithoutLlm:
    'לא הצלחתי לבדוק את התשובה הזאת. כתבו את התשובה הסופית, או את הצעד הבא כמשוואה.',
  safeSentence: 'אני לא יכול לתת את התשובה, אבל אשמח לעזור בצעד הבא.',
};

/** The two outcomes that are no assistant response and no mistake: the route gives each its http status. */
export type ActionRefusal = Extract<ErrorCode, 'exercise_solved' | 'assistant_unavailable'>;

export type ActionOutcome =
  | { kind: 'response'; assistantResponse: AssistantResponse }
  | { kind: 'refusal'; reason: ActionRefusal };

export interface StudentActionInExercise {
  subject: Subject;
  exercise: Exercise;
  sessions: Sessions;
  /** null when there is no key. */
  llm: Llm | null;
  action: StudentAction;
}

/** What one action works with: the exercise, the session of the student in it, and the LLM. */
interface ActionContext {
  subject: Subject;
  exercise: Exercise;
  session: Session;
  llm: Llm | null;
}

function refusal(reason: ActionRefusal): ActionOutcome {
  return { kind: 'refusal', reason };
}

function inSession({ subject, exercise, session }: ActionContext): ExerciseInSession {
  return { subject, exercise, history: session.history };
}

/** null when the JSON of the LLM has no text in `message`. */
function readMessage(json: unknown): string | null {
  if (typeof json !== 'object' || json === null || !('message' in json)) {
    return null;
  }
  const { message } = json;
  return typeof message === 'string' && message.trim() !== '' ? message : null;
}

/** What the LLM returns when it judges an answer: one boolean per criterion, in their order. */
interface JudgedAnswer {
  criteriaMet: boolean[];
  message: string;
}

/** null when the message is missing or the booleans are not exactly one per criterion. */
function readJudgedAnswer(json: unknown, criteriaCount: number): JudgedAnswer | null {
  const message = readMessage(json);
  if (
    message === null ||
    typeof json !== 'object' ||
    json === null ||
    !('criteriaMet' in json) ||
    !Array.isArray(json.criteriaMet)
  ) {
    return null;
  }
  const values: unknown[] = json.criteriaMet;
  const criteriaMet = values.filter((value) => typeof value === 'boolean');
  return values.length === criteriaCount && criteriaMet.length === criteriaCount
    ? { criteriaMet, message }
    : null;
}

/**
 * The one line that the server logs for a failed call: the class name of the error and its http
 * status. Never its message and never the error itself: the API quotes the key in the text of a
 * 401, and the error of the SDK holds the request. An error of the connection has no status.
 */
function describeFailedCall(thrown: unknown): string {
  const className = thrown instanceof Error ? thrown.constructor.name : typeof thrown;
  const hasHttpStatus =
    typeof thrown === 'object' &&
    thrown !== null &&
    'status' in thrown &&
    typeof thrown.status === 'number';
  return hasHttpStatus
    ? `The LLM call failed: ${className} ${thrown.status}`
    : `The LLM call failed: ${className}, no http status`;
}

/**
 * One call. null is the one failure path: no key, a rejected call (a timeout, an API error), or
 * JSON in the wrong shape.
 */
async function askLlm<Answer>(
  llm: Llm | null,
  request: LlmRequest,
  readAnswer: (json: unknown) => Answer | null,
): Promise<Answer | null> {
  if (llm === null) {
    return null;
  }
  let json: unknown;
  try {
    json = await llm.generateJson(request.messages, request.jsonSchema);
  } catch (thrown) {
    // The student gets a fixed message or a 503 either way, so this line is the only trace.
    console.error(describeFailedCall(thrown));
    return null;
  }
  return readAnswer(json);
}

function answersOfStudent(session: Session, answerNow?: string): string[] {
  const earlierAnswers = session.history.flatMap((historyItem) =>
    historyItem.kind === 'answer' ? [historyItem.answer] : [],
  );
  return answerNow === undefined ? earlierAnswers : [...earlierAnswers, answerNow];
}

/**
 * The guard of ARCHITECTURE.md section 10, for a message of an unsolved exercise. A message that
 * gives the solution away is asked for once more; when the second one reveals too, or does not
 * come, the student gets the safe sentence.
 */
async function passThroughGuard(
  { subject, exercise }: ActionContext,
  message: string,
  studentAnswers: string[],
  askOnceMore: () => Promise<string | null>,
): Promise<string> {
  const reveals = (candidate: string): boolean =>
    subject.revealsSolution?.(exercise, candidate, studentAnswers) ?? false;

  if (!reveals(message)) {
    return message;
  }
  const secondMessage = await askOnceMore();
  return secondMessage !== null && !reveals(secondMessage)
    ? secondMessage
    : fixedMessages.safeSentence;
}

function recordAnswerAndRespond(
  session: Session,
  answer: AnswerInHistory,
  madeProgress: boolean,
  message: string,
): ActionOutcome {
  session.recordAnswer(answer, { madeProgress }, message);
  return {
    kind: 'response',
    assistantResponse: { status: answer.status, message, helpLevel: session.helpLevel },
  };
}

/** A help click: the hint is written for the next level, and the level rises only when the hint came. */
async function handleHelpClick(context: ActionContext): Promise<ActionOutcome> {
  const { session, llm } = context;
  const request = buildHintRequest(inSession(context), session.helpLevelAfterHelpClick());
  const hint = await askLlm(llm, request, readMessage);
  if (hint === null) {
    return refusal('assistant_unavailable');
  }
  const message = await passThroughGuard(context, hint, answersOfStudent(session), () =>
    askLlm(llm, withLineAfterRevealingMessage(request), readMessage),
  );
  session.recordHelpClick(message);
  return {
    kind: 'response',
    assistantResponse: { status: null, message, helpLevel: session.helpLevel },
  };
}

/** An answer in a subject with `checkAnswer`: code decides the status, the LLM only words the feedback. */
async function handleCheckedAnswer(
  context: ActionContext,
  checkAnswer: NonNullable<Subject['checkAnswer']>,
  answer: string,
): Promise<ActionOutcome> {
  const { exercise, session, llm } = context;
  const status = checkAnswer(exercise, answer);

  switch (status) {
    case 'correct':
      return recordAnswerAndRespond(session, { answer, status }, true, fixedMessages.correct);
    case 'partial':
      return recordAnswerAndRespond(session, { answer, status }, true, fixedMessages.partial);
    case 'incorrect':
    case 'unclear': {
      const request = buildFeedbackRequest(inSession(context), answer, status, session.helpLevel);
      const feedback = await askLlm(llm, request, readMessage);
      // Code already decided the status, so without the LLM the student still gets it.
      const message =
        feedback === null
          ? status === 'incorrect'
            ? fixedMessages.incorrectWithoutLlm
            : fixedMessages.unclearWithoutLlm
          : await passThroughGuard(context, feedback, answersOfStudent(session, answer), () =>
              askLlm(llm, withLineAfterRevealingMessage(request), readMessage),
            );
      return recordAnswerAndRespond(session, { answer, status }, false, message);
    }
    default: {
      const unknownStatus: never = status;
      return unknownStatus;
    }
  }
}

function statusOfJudgedAnswer(criteriaMet: number, criteriaCount: number): AnswerStatus {
  if (criteriaMet === criteriaCount) {
    return 'correct';
  }
  return criteriaMet > 0 ? 'partial' : 'incorrect';
}

/** No answer yet counts as 0, so the first answer that meets a criterion is progress. */
function criteriaMetByPreviousAnswer(session: Session): number {
  const previousAnswer = session.history.findLast((historyItem) => historyItem.kind === 'answer');
  return previousAnswer?.criteriaMet ?? 0;
}

/**
 * An answer in a subject without `checkAnswer`: one call returns whether each criterion is met and
 * a message, and code turns the judgement into a status.
 */
async function handleJudgedAnswer(context: ActionContext, answer: string): Promise<ActionOutcome> {
  const { exercise, session, llm } = context;
  const criteriaCount = exercise.criteria?.length ?? 0;
  if (criteriaCount === 0) {
    // With no criterion "every criterion is met" is true for any answer.
    throw new Error(`The exercise ${exercise.id} has neither a validator nor a criterion`);
  }

  const request = buildJudgingRequest(inSession(context), answer, session.helpLevel);
  const readAnswer = (json: unknown) => readJudgedAnswer(json, criteriaCount);
  const judgedAnswer = await askLlm(llm, request, readAnswer);
  if (judgedAnswer === null) {
    return refusal('assistant_unavailable');
  }

  const criteriaMet = judgedAnswer.criteriaMet.filter((isMet) => isMet).length;
  const status = statusOfJudgedAnswer(criteriaMet, criteriaCount);
  // The guard does not run on a solved exercise. On any other, the second call replaces only the
  // message: the status stays the one of the first call.
  const message =
    status === 'correct'
      ? judgedAnswer.message
      : await passThroughGuard(
          context,
          judgedAnswer.message,
          answersOfStudent(session, answer),
          async () => {
            const secondAnswer = await askLlm(
              llm,
              withLineAfterRevealingMessage(request),
              readAnswer,
            );
            return secondAnswer?.message ?? null;
          },
        );
  const madeProgress = criteriaMet > criteriaMetByPreviousAnswer(session);
  return recordAnswerAndRespond(session, { answer, status, criteriaMet }, madeProgress, message);
}

/** One student action, start to end. It reads the subject only through the fields of `Subject`. */
export async function handleAction({
  subject,
  exercise,
  sessions,
  llm,
  action,
}: StudentActionInExercise): Promise<ActionOutcome> {
  const session = sessions.sessionOf(action.sessionId, exercise.id);
  if (session.solved) {
    return refusal('exercise_solved');
  }
  const context: ActionContext = { subject, exercise, session, llm };

  switch (action.action) {
    case 'help':
      return handleHelpClick(context);
    case 'answer':
      return subject.checkAnswer === undefined
        ? handleJudgedAnswer(context, action.answer)
        : handleCheckedAnswer(context, subject.checkAnswer, action.answer);
    default: {
      const unknownAction: never = action;
      return unknownAction;
    }
  }
}
