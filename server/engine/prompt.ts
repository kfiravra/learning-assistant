import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { AnswerStatus } from '../../shared/api';
import type { Exercise, Subject } from '../subjects/subject';
import type { LlmJsonSchema, LlmMessage } from './llm';
import type { HistoryItem } from './session';

/** The prompt takes the last items only; the session keeps all of them. */
const historyLimit = 12;

/** Feedback on an answer is written at this level when no help was asked yet. */
const lowestHelpLevelOfFeedback = 1;

/** What the assistant may do at each help level: the table of ARCHITECTURE.md section 9. */
const allowedAtHelpLevel = new Map([
  [1, 'ask one guiding question; give no information'],
  [2, 'name the rule or the missing idea; do not apply it'],
  [3, 'point at the exact next move; do not carry it out'],
]);

/** A student's text enters a message only between these two. */
const markerName = 'student_text';
const studentTextStart = `<${markerName}>`;
const studentTextEnd = `</${markerName}>`;

/** Sent once more after a message that gave the solution away: the same messages and this line. */
const lineAfterRevealingMessage =
  'Your last message for this situation was not sent, because it gave the solution away. ' +
  'Write a new message that keeps to every rule and to the help level: no final answer, and nothing written for the student.';

/** The last line of a request when the session already holds a message of the assistant. */
const lineAgainstRepeating =
  'Your earlier messages are above. Do not send any of them again word for word: put the help in other words.';

// The path starts at this file, not at the working directory.
const tutorRules = readFileSync(path.join(import.meta.dirname, 'tutor-rules.md'), 'utf8');

// How a status is put to the LLM. `unclear` is neither a wrong answer nor a right one.
const statusForLlm: Record<AnswerStatus, string> = {
  correct: 'correct: the exercise is solved',
  partial: 'partial: right so far, and not yet all that the exercise asks for',
  incorrect: 'incorrect',
  unclear: 'the system could not check this answer; it is not known whether it is right',
};

/** One request to the LLM: what `Llm.generateJson` takes. */
export interface LlmRequest {
  messages: LlmMessage[];
  jsonSchema: LlmJsonSchema;
}

/** What every request needs, whatever the student just did. */
export interface ExerciseInSession {
  subject: Subject;
  exercise: Exercise;
  history: readonly HistoryItem[];
}

const messageSchema: LlmJsonSchema = {
  name: 'assistant_message',
  schema: {
    type: 'object',
    properties: { message: { type: 'string' } },
    required: ['message'],
    additionalProperties: false,
  },
};

/** `criteriaMet` stands before `message`, so the model judges before it words the feedback. */
function judgedAnswerSchema(criteriaCount: number): LlmJsonSchema {
  return {
    name: 'judged_answer',
    schema: {
      type: 'object',
      properties: {
        criteriaMet: {
          type: 'array',
          items: { type: 'boolean' },
          minItems: criteriaCount,
          maxItems: criteriaCount,
        },
        message: { type: 'string' },
      },
      required: ['criteriaMet', 'message'],
      additionalProperties: false,
    },
  };
}

/**
 * A student who types a marker must not be able to close the marked text early. A marker with
 * spaces or a line break inside its brackets is removed too: a model may read it as the marker.
 */
function withoutMarkers(studentText: string): string {
  const withFewerMarkers = studentText.replace(
    new RegExp(`<\\s*/?\\s*${markerName}\\s*>`, 'gi'),
    '',
  );
  // Again until nothing changes: removing one marker can join the two halves of another.
  return withFewerMarkers === studentText ? studentText : withoutMarkers(withFewerMarkers);
}

function betweenMarkers(studentText: string): string {
  return `${studentTextStart}${withoutMarkers(studentText)}${studentTextEnd}`;
}

function describeHelpLevel(helpLevel: number): string {
  const allowed = allowedAtHelpLevel.get(helpLevel);
  if (allowed === undefined) {
    throw new Error(`No help is defined for the help level ${helpLevel}`);
  }
  return `Help level: ${helpLevel}. At this level you may: ${allowed}.`;
}

function systemMessage(subject: Subject): LlmMessage {
  return {
    role: 'system',
    content: [
      tutorRules.trim(),
      subject.guidelines.trim(),
      `The markers around a student's text are ${studentTextStart} and ${studentTextEnd}.`,
      'Return JSON. `message` is the text that the student reads.',
    ].join('\n\n'),
  };
}

function historyMessage(historyItem: HistoryItem): LlmMessage {
  switch (historyItem.kind) {
    case 'answer':
      return {
        role: 'user',
        content: [
          `The student answered: ${betweenMarkers(historyItem.answer)}`,
          `Status from the system: ${statusForLlm[historyItem.status]}.`,
        ].join('\n'),
      };
    case 'help':
      return {
        role: 'user',
        content: `The student clicked the help button. Help level: ${historyItem.helpLevel}.`,
      };
    case 'assistant':
      return { role: 'assistant', content: historyItem.message };
    default: {
      const unknownItem: never = historyItem;
      return unknownItem;
    }
  }
}

function listCriteria(criteria: string[]): string {
  return criteria.map((criterion, position) => `${position + 1}. ${criterion}`).join('\n');
}

/**
 * Where the student stands: their last answer that the system marked as right so far. Code reads it
 * from the whole history of the session, because the prompt carries only the last items of it.
 */
function linesOfWhereTheStudentStands(history: readonly HistoryItem[]): string[] {
  const lastRightAnswer = history.findLast(
    (historyItem) => historyItem.kind === 'answer' && historyItem.status === 'partial',
  );
  return lastRightAnswer?.kind === 'answer'
    ? [
        `The last answer of the student that the system marked as right so far: ${betweenMarkers(lastRightAnswer.answer)}. ` +
          'The student stands there now: help with what comes after it.',
      ]
    : [];
}

/** The messages of one call, as ARCHITECTURE.md section 9 lists them. */
function buildMessages(
  { subject, exercise, history }: ExerciseInSession,
  linesOfTheSituation: string[],
): LlmMessage[] {
  return [
    systemMessage(subject),
    ...history.slice(-historyLimit).map(historyMessage),
    {
      role: 'user',
      content: [
        `The exercise: ${exercise.instructions}`,
        ...linesOfWhereTheStudentStands(history),
        ...linesOfTheSituation,
        ...(history.some((historyItem) => historyItem.kind === 'assistant')
          ? [lineAgainstRepeating]
          : []),
      ].join('\n'),
    },
  ];
}

/**
 * Feedback on an answer whose status code already decided. The status goes in as a fact; the
 * equation of the exercise and its solution never enter a message.
 */
export function buildFeedbackRequest(
  exerciseInSession: ExerciseInSession,
  answer: string,
  status: AnswerStatus,
  helpLevel: number,
): LlmRequest {
  return {
    messages: buildMessages(exerciseInSession, [
      `The student answered: ${betweenMarkers(answer)}`,
      `Status from the system: ${statusForLlm[status]}.`,
      describeHelpLevel(Math.max(helpLevel, lowestHelpLevelOfFeedback)),
      'Write the feedback for the student in `message`.',
    ]),
    jsonSchema: messageSchema,
  };
}

/** An answer that only the LLM can check: it judges every criterion and words the feedback. */
export function buildJudgingRequest(
  exerciseInSession: ExerciseInSession,
  answer: string,
  helpLevel: number,
): LlmRequest {
  const criteria = exerciseInSession.exercise.criteria ?? [];
  return {
    messages: buildMessages(exerciseInSession, [
      `The student answered: ${betweenMarkers(answer)}`,
      'Judge the answer against each criterion. The criteria are for you only: never quote them and never say what they ask for.',
      listCriteria(criteria),
      'In `criteriaMet` return one boolean per criterion, in the same order: true when the answer meets it.',
      'Then write the feedback for the student in `message`. When every criterion is met the exercise is solved: say what works in the answer. Otherwise keep to the help level.',
      describeHelpLevel(Math.max(helpLevel, lowestHelpLevelOfFeedback)),
    ]),
    jsonSchema: judgedAnswerSchema(criteria.length),
  };
}

/** A hint after a help click, at the level that the click reaches. */
export function buildHintRequest(
  exerciseInSession: ExerciseInSession,
  helpLevel: number,
): LlmRequest {
  const criteria = exerciseInSession.exercise.criteria ?? [];
  const linesAboutCriteria =
    criteria.length === 0
      ? []
      : [
          'What a full answer needs. This list is for you only: never quote it and never say what it asks for.',
          listCriteria(criteria),
        ];
  return {
    messages: buildMessages(exerciseInSession, [
      'The student clicked the help button.',
      ...linesAboutCriteria,
      describeHelpLevel(helpLevel),
      'Write the hint for the student in `message`.',
    ]),
    jsonSchema: messageSchema,
  };
}

/** The second call of the guard: the same messages with one added line. */
export function withLineAfterRevealingMessage(request: LlmRequest): LlmRequest {
  return {
    ...request,
    messages: [...request.messages, { role: 'system', content: lineAfterRevealingMessage }],
  };
}
