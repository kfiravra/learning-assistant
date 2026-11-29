import type { AssistantResponse, ErrorCode, StudentAction } from '../../shared/api';
import type { Exercise, StatusOfAcceptedAnswer, Subject } from '../subjects/subject';
import { hasBlockedWord } from './blocked-words';
import type { Llm } from './llm';
import {
  buildFeedbackRequest,
  buildHintRequest,
  buildJudgingRequest,
  buildScreeningRequest,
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
  inappropriate: 'בואו נשמור על שפה מכבדת. כתבו את התשובה שלכם לתרגיל.',
};

/** The two outcomes that are no assistant response and no mistake: the route gives each its http status. */
export type ActionRefusal = Extract<ErrorCode, 'exercise_solved' | 'assistant_unavailable'>;

export type ActionOutcome =
  | { type: 'response'; assistantResponse: AssistantResponse }
  | { type: 'refusal'; reason: ActionRefusal };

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
  return { type: 'refusal', reason };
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

/** What the screening call returns: whether the text is fit for a classroom of children. */
interface Screening {
  appropriate: boolean;
}

/** null when `appropriate` is missing or is no boolean. */
function readScreening(json: unknown): Screening | null {
  if (
    typeof json !== 'object' ||
    json === null ||
    !('appropriate' in json) ||
    typeof json.appropriate !== 'boolean'
  ) {
    return null;
  }
  return { appropriate: json.appropriate };
}

/** What the LLM returns when it judges the text of the student: one boolean per criterion, in their order. */
interface JudgedAnswer {
  /** The newest answer is an attempt at the exercise, not a request, a question or other text. */
  isAttempt: boolean;
  criteriaMet: boolean[];
  message: string;
}

/** null when a field is missing or the booleans of the criteria are not exactly one per criterion. */
function readJudgedAnswer(json: unknown, criteriaCount: number): JudgedAnswer | null {
  const message = readMessage(json);
  if (
    message === null ||
    typeof json !== 'object' ||
    json === null ||
    !('isAttempt' in json) ||
    typeof json.isAttempt !== 'boolean' ||
    !('criteriaMet' in json) ||
    !Array.isArray(json.criteriaMet)
  ) {
    return null;
  }
  const values: unknown[] = json.criteriaMet;
  const criteriaMet = values.filter((value) => typeof value === 'boolean');
  return values.length === criteriaCount && criteriaMet.length === criteriaCount
    ? { isAttempt: json.isAttempt, criteriaMet, message }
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
    historyItem.type === 'answer' ? [historyItem.answer] : [],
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

/**
 * What an answer comes to, before anything is written into the session: the screening may still
 * refuse the text, and a refused answer leaves the session as it was.
 */
type AnswerResult =
  | { type: 'accepted'; answer: AnswerInHistory; madeProgress: boolean; message: string }
  | { type: 'unavailable' };

function accepted(answer: AnswerInHistory, madeProgress: boolean, message: string): AnswerResult {
  return { type: 'accepted', answer, madeProgress, message };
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
    type: 'response',
    assistantResponse: { status: null, message, helpLevel: session.helpLevel },
  };
}

/**
 * An answer whose status code decided. The LLM only words the feedback, and only for an answer
 * that is not right: a correct answer and a correct step get a fixed message and no call.
 */
async function wordCheckedAnswer(
  context: ActionContext,
  status: StatusOfAcceptedAnswer,
  answer: string,
): Promise<AnswerResult> {
  const { session, llm } = context;

  switch (status) {
    case 'correct':
      return accepted({ answer, status }, true, fixedMessages.correct);
    case 'partial':
      return accepted({ answer, status }, true, fixedMessages.partial);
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
      return accepted({ answer, status }, false, message);
    }
    default: {
      const unknownStatus: never = status;
      return unknownStatus;
    }
  }
}

function statusOfJudgedAnswer(criteriaMet: number, criteriaCount: number): StatusOfAcceptedAnswer {
  if (criteriaMet === criteriaCount) {
    return 'correct';
  }
  return criteriaMet > 0 ? 'partial' : 'incorrect';
}

/**
 * How many criteria the text of the student met before this answer. No answer yet counts as 0, so
 * the first answer that meets a criterion is progress. An answer that was left out judged nothing.
 */
function criteriaMetBeforeThisAnswer(session: Session): number {
  for (const historyItem of session.history.toReversed()) {
    if (historyItem.type === 'answer' && historyItem.leftOut === undefined) {
      return historyItem.criteriaMet ?? 0;
    }
  }
  return 0;
}

/**
 * An answer in a subject without `checkAnswer`: one call judges everything the student wrote for
 * the exercise against the criteria and returns a message, and code turns the judgement into a
 * status. `isAttempt` of the same call is acted on here, by code and for every subject.
 */
async function judgeAnswer(context: ActionContext, answer: string): Promise<AnswerResult> {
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
    return { type: 'unavailable' };
  }

  // The second call of the guard replaces only the message: the judgement stays the one of the
  // first call.
  const askForMessageOnceMore = async () => {
    const secondAnswer = await askLlm(llm, withLineAfterRevealingMessage(request), readAnswer);
    return secondAnswer?.message ?? null;
  };

  if (!judgedAnswer.isAttempt) {
    // A request to the tutor or a question is no step forward, also when its words meet a
    // criterion: "written in English" is true for "write it for me".
    const message = await passThroughGuard(
      context,
      judgedAnswer.message,
      answersOfStudent(session, answer),
      askForMessageOnceMore,
    );
    return accepted({ answer, status: 'incorrect', leftOut: 'notAnAttempt' }, false, message);
  }

  const criteriaMet = judgedAnswer.criteriaMet.filter((isMet) => isMet).length;
  const status = statusOfJudgedAnswer(criteriaMet, criteriaCount);
  // The guard does not run on a solved exercise.
  const message =
    status === 'correct'
      ? judgedAnswer.message
      : await passThroughGuard(
          context,
          judgedAnswer.message,
          answersOfStudent(session, answer),
          askForMessageOnceMore,
        );
  const madeProgress = criteriaMet > criteriaMetBeforeThisAnswer(session);
  return accepted({ answer, status, criteriaMet }, madeProgress, message);
}

/** A refused answer: one fixed message, and the session stays exactly as it was. */
function refuseAsInappropriate(session: Session): ActionOutcome {
  return {
    type: 'response',
    assistantResponse: {
      status: 'inappropriate',
      message: fixedMessages.inappropriate,
      helpLevel: session.helpLevel,
    },
  };
}

/**
 * An answer, in the order of ARCHITECTURE.md section 8: the blocked-words list, the screening
 * call, then the validator or the judge. Nothing is written into the session before the screening
 * is back.
 */
async function handleAnswer(context: ActionContext, answer: string): Promise<ActionOutcome> {
  const { subject, exercise, session, llm } = context;

  if (hasBlockedWord(answer)) {
    return refuseAsInappropriate(session);
  }

  // The validator is code, so it costs nothing to run it first. An answer that it read as math is
  // a number or an equation: it cannot be rude, and the screening call is skipped.
  const statusFromCode = subject.checkAnswer?.(exercise, answer);
  const wasReadAsMath = statusFromCode !== undefined && statusFromCode !== 'unclear';
  const screening = wasReadAsMath
    ? null
    : askLlm(llm, buildScreeningRequest(answer), readScreening);

  // The call that judges the answer or words its feedback starts beside the screening call, so the
  // student waits for one call and not for two. Its result is dropped when the text is refused.
  const pendingResult =
    statusFromCode === undefined
      ? judgeAnswer(context, answer)
      : wordCheckedAnswer(context, statusFromCode, answer);

  // No key, or a failed screening call: the blocked-words list was the only screen.
  if ((await screening)?.appropriate === false) {
    return refuseAsInappropriate(session);
  }

  const result = await pendingResult;
  if (result.type === 'unavailable') {
    return refusal('assistant_unavailable');
  }
  session.recordAnswer(result.answer, { madeProgress: result.madeProgress }, result.message);
  return {
    type: 'response',
    assistantResponse: {
      status: result.answer.status,
      message: result.message,
      helpLevel: session.helpLevel,
    },
  };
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
      return handleAnswer(context, action.answer);
    default: {
      const unknownAction: never = action;
      return unknownAction;
    }
  }
}
