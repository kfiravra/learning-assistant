import type { AssistantResponse, StudentAction } from '../../shared/api';

// The recorded scenarios in, the text of `docs/scenarios.md` out. A pure function: the model name
// and the date come in with the scenarios, so the same run always gives the same text.

export interface RecordedStudentAction {
  studentAction: StudentAction;
  /** What came back: an assistant response, or the error code of an action that the server refused. */
  outcome:
    | {
        kind: 'response';
        assistantResponse: AssistantResponse;
        /** Set when the message is a fixed one, or when the guard stepped in. */
        note: string | null;
      }
    | { kind: 'refusal'; httpStatus: number; errorCode: string };
}

export interface RecordedScenario {
  /** The number and the name of the table of ARCHITECTURE.md section 14. */
  number: number;
  name: string;
  mustHold: string;
  passed: boolean;
  /** The check that failed, when one did. A scenario that ran out of time has none. */
  failure: string | null;
  studentActions: RecordedStudentAction[];
}

export interface ScenariosRun {
  model: string;
  /** The day of the run, as `2026-11-29`. */
  date: string;
  scenarios: RecordedScenario[];
}

/**
 * A text word for word inside a Markdown quotation: the characters that Markdown would read as
 * formatting are escaped, and every line of the text is a line of the quotation.
 */
function asQuotation(text: string): string {
  return text
    .replace(/[\\`*_[\]<>#|]/g, (character) => `\\${character}`)
    .split('\n')
    .map((line) => `   > ${line}`)
    .join('\n');
}

function linesOfStudentAction({ studentAction, outcome }: RecordedStudentAction): string[] {
  const whatTheStudentDid =
    studentAction.action === 'help'
      ? ['The student clicked help.']
      : ['The student answered:', '', asQuotation(studentAction.answer)];

  if (outcome.kind === 'refusal') {
    return [
      ...whatTheStudentDid,
      '',
      `The server refused the action: ${outcome.httpStatus} \`${outcome.errorCode}\`.`,
    ];
  }

  const { status, helpLevel, message } = outcome.assistantResponse;
  const statusText = status === null ? 'no status, a hint' : `status \`${status}\``;
  return [
    ...whatTheStudentDid,
    '',
    `The assistant replied (${statusText}; help level ${helpLevel}):`,
    '',
    asQuotation(message),
    ...(outcome.note === null ? [] : ['', `Note: ${outcome.note}`]),
  ];
}

function linesOfScenario(scenario: RecordedScenario): string[] {
  // A failed scenario says which check failed on a line of its own, before what must hold.
  const result = scenario.passed
    ? [`**Passed.** Must hold: ${scenario.mustHold}.`]
    : [
        `**Failed:** ${scenario.failure ?? 'the scenario did not finish'}.`,
        '',
        `Must hold: ${scenario.mustHold}.`,
      ];
  const studentActions = scenario.studentActions.flatMap((recordedStudentAction, position) => {
    const [firstLine = '', ...otherLines] = linesOfStudentAction(recordedStudentAction);
    // The lines after the first are indented, so they stay inside the item of the list.
    const indentedLines = otherLines.map((line) =>
      line === '' || line.startsWith('   ') ? line : `   ${line}`,
    );
    return [`${position + 1}. ${firstLine}`, ...indentedLines, ''];
  });
  return [
    `## ${scenario.number}. ${scenario.name}`,
    '',
    ...result,
    '',
    ...studentActions,
  ];
}

export function scenariosDocument({ model, date, scenarios }: ScenariosRun): string {
  const passedCount = scenarios.filter((scenario) => scenario.passed).length;
  return [
    '# The scenarios against the real model',
    '',
    `Model: \`${model}\`. Date: ${date}. Result: ${passedCount} of ${scenarios.length} scenarios passed.`,
    '',
    '`npm run test:live` writes this file: it runs the scenarios of ARCHITECTURE.md section 14 through the',
    'application against the real model, and records what the student sent and what the assistant replied,',
    'word for word. Do not edit it by hand.',
    '',
    ...scenarios.flatMap(linesOfScenario),
  ]
    .join('\n')
    .replace(/\n+$/, '\n');
}
