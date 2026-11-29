import { describe, expect, test } from 'vitest';
import { createSessions, highestHelpLevel, sessionLimit } from '../../server/engine/session';

describe('a session', () => {
  test('a new session is at help level 0, unsolved, with an empty history', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');

    expect(session.helpLevel).toBe(0);
    expect(session.solved).toBe(false);
    expect(session.history).toEqual([]);
  });

  test('each help click raises the help level by one', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');

    session.recordHelpClick('רמז ראשון');
    expect(session.helpLevel).toBe(1);

    session.recordHelpClick('רמז שני');
    expect(session.helpLevel).toBe(2);
  });

  test('the help level stops at 3', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');

    for (let click = 1; click <= 5; click += 1) {
      session.recordHelpClick('רמז');
    }

    expect(highestHelpLevel).toBe(3);
    expect(session.helpLevel).toBe(3);
  });

  test('the level that a help click will reach is known before the click is recorded', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');

    expect(session.helpLevelAfterHelpClick()).toBe(1);
    expect(session.helpLevel).toBe(0);

    session.recordHelpClick('רמז');
    session.recordHelpClick('רמז');
    session.recordHelpClick('רמז');
    expect(session.helpLevelAfterHelpClick()).toBe(3);
  });

  test('progress sets the help level back to 0', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');
    session.recordHelpClick('רמז');
    session.recordHelpClick('רמז');

    session.recordAnswer(
      { answer: '3x = 15', status: 'partial' },
      { madeProgress: true },
      'צעד נכון',
    );

    expect(session.helpLevel).toBe(0);
    expect(session.solved).toBe(false);
  });

  test('an answer with no progress leaves the help level as it was', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');
    session.recordHelpClick('רמז');
    session.recordHelpClick('רמז');

    session.recordAnswer({ answer: '4', status: 'incorrect' }, { madeProgress: false }, 'לא נכון');

    expect(session.helpLevel).toBe(2);
  });

  test('a correct answer solves the exercise and sets the help level back to 0', () => {
    const session = createSessions().sessionOf('student-1', 'equation-1');
    session.recordHelpClick('רמז');

    session.recordAnswer({ answer: '5', status: 'correct' }, { madeProgress: true }, 'נכון!');

    expect(session.solved).toBe(true);
    expect(session.helpLevel).toBe(0);
  });

  test('the history keeps every answer, help click and assistant message in order', () => {
    const session = createSessions().sessionOf('student-1', 'animal-1');

    session.recordHelpClick('רמז');
    session.recordAnswer(
      { answer: 'my dog big', status: 'partial', criteriaMet: 2 },
      { madeProgress: true },
      'יפה',
    );

    expect(session.history).toEqual([
      { kind: 'help', helpLevel: 1 },
      { kind: 'assistant', message: 'רמז' },
      { kind: 'answer', answer: 'my dog big', status: 'partial', criteriaMet: 2 },
      { kind: 'assistant', message: 'יפה' },
    ]);
  });
});

describe('the sessions', () => {
  test('two exercises of one student have two sessions', () => {
    const sessions = createSessions();

    sessions.sessionOf('student-1', 'equation-1').recordHelpClick('רמז');

    expect(sessions.sessionOf('student-1', 'equation-1').helpLevel).toBe(1);
    expect(sessions.sessionOf('student-1', 'addition-1').helpLevel).toBe(0);
  });

  test('two students in one exercise have two sessions', () => {
    const sessions = createSessions();

    sessions.sessionOf('student-1', 'equation-1').recordHelpClick('רמז');

    expect(sessions.sessionOf('student-2', 'equation-1').helpLevel).toBe(0);
  });

  test('the same two ids give the same session again', () => {
    const sessions = createSessions();

    expect(sessions.sessionOf('student-1', 'equation-1')).toBe(
      sessions.sessionOf('student-1', 'equation-1'),
    );
  });

  test('two different pairs of ids never share a session, whatever characters the ids have', () => {
    const sessions = createSessions();

    sessions.sessionOf('a:b', 'c').recordHelpClick('רמז');
    sessions.sessionOf('a","b', 'c').recordHelpClick('רמז');

    expect(sessions.sessionOf('a', 'b:c').helpLevel).toBe(0);
    expect(sessions.sessionOf('a', 'b","c').helpLevel).toBe(0);
  });

  test('every call of createSessions has sessions of its own', () => {
    createSessions().sessionOf('student-1', 'equation-1').recordHelpClick('רמז');

    expect(createSessions().sessionOf('student-1', 'equation-1').helpLevel).toBe(0);
  });

  test('with 501 sessions the first one is gone and the second is still there', () => {
    const sessions = createSessions();
    expect(sessionLimit).toBe(500);

    for (let student = 1; student <= 501; student += 1) {
      sessions.sessionOf(`student-${student}`, 'equation-1').recordHelpClick('רמז');
    }

    // The second is read first: reading a dropped session creates it again, and that drops the oldest.
    expect(sessions.sessionOf('student-2', 'equation-1').helpLevel).toBe(1);
    expect(sessions.sessionOf('student-501', 'equation-1').helpLevel).toBe(1);
    expect(sessions.sessionOf('student-1', 'equation-1').helpLevel).toBe(0);
  });
});
