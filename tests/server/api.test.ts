import request from 'supertest';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../../server/app';
import { mathSubject } from '../../server/subjects/math/subject';
import { createFakeLlm } from './fakeLlm';

const actionsOfEquation = '/api/exercises/equation-1/actions';
const sessionId = 'a-session-of-the-test';

// The fixed messages of ARCHITECTURE.md section 8.
const correctMessage = 'נכון! פתרתם את התרגיל.';
const partialMessage = 'צעד נכון. המשיכו.';

// The server writes to console.error when a call to the LLM fails and when a request ends in 500.
// Kept out of the output of the tests, and read by the tests of those lines.
beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GET /api/health', () => {
  test('says the LLM is not available when there is no key', async () => {
    const response = await request(createApp({ llm: null })).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', llm: false });
  });

  test('says the LLM is available when there is one', async () => {
    const response = await request(createApp({ llm: createFakeLlm() })).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', llm: true });
  });
});

describe('GET /api/exercises', () => {
  // The table of ARCHITECTURE.md section 7, with the names and the titles that Kfir decided.
  const publicExercises = [
    {
      id: 'equation-1',
      subjectId: 'math',
      subjectName: 'מתמטיקה',
      title: 'משוואה',
      instructions: 'פתרו את המשוואה: 3x + 4 = 19',
    },
    {
      id: 'addition-1',
      subjectId: 'math',
      subjectName: 'מתמטיקה',
      title: 'חיבור',
      instructions: 'חשבו: 47 + 38',
    },
    {
      id: 'subtraction-1',
      subjectId: 'math',
      subjectName: 'מתמטיקה',
      title: 'חיסור',
      instructions: 'חשבו: 92 - 57',
    },
    {
      id: 'animal-1',
      subjectId: 'english',
      subjectName: 'אנגלית',
      title: 'החיה האהובה עליי',
      instructions: 'כתבו באנגלית שלושה משפטים שמתארים את החיה האהובה עליכם.',
    },
    {
      id: 'evaporation-1',
      subjectId: 'science',
      subjectName: 'מדעים',
      title: 'התאדות',
      instructions: 'הסבירו מדוע מים מתאדים מהר יותר כשהטמפרטורה עולה.',
    },
  ];

  test('returns the five exercises, each with exactly the five fields of PublicExercise', async () => {
    const response = await request(createApp({ llm: null })).get('/api/exercises');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(publicExercises);
  });

  test('nothing private leaves the server: no equation, no criteria, no guidelines', async () => {
    const response = await request(createApp({ llm: null })).get('/api/exercises');

    for (const privateText of [
      'equation"',
      'criteria',
      'guidelines',
      'x = 47 + 38',
      'x = 92 - 57',
      'The text is written in English',
      'water particles',
      'Guidelines for',
    ]) {
      expect(response.text).not.toContain(privateText);
    }
  });
});

describe('POST /api/exercises/:id/actions', () => {
  test('an answer in math returns an assistant response', async () => {
    const app = createApp({ llm: createFakeLlm() });

    const response = await request(app)
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId, answer: '3x = 15' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'partial', message: partialMessage, helpLevel: 0 });
  });

  test('a help click returns an assistant response with no status and the help level', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('מה תעשו לשני האגפים?');

    const response = await request(createApp({ llm }))
      .post(actionsOfEquation)
      .send({ action: 'help', sessionId });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: null,
      message: 'מה תעשו לשני האגפים?',
      helpLevel: 1,
    });
  });

  test('an answer that the LLM judges returns the status that code set', async () => {
    const llm = createFakeLlm();
    llm.queueJudgedAnswer([true, false], 'מה קורה לחלקיקים כשחם?');

    const response = await request(createApp({ llm }))
      .post('/api/exercises/evaporation-1/actions')
      .send({ action: 'answer', sessionId, answer: 'כי חם' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'partial',
      message: 'מה קורה לחלקיקים כשחם?',
      helpLevel: 0,
    });
  });

  test('the answer is trimmed before it is checked', async () => {
    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId, answer: '  5 \n' });

    expect(response.body).toEqual({ status: 'correct', message: correctMessage, helpLevel: 0 });
  });

  test('a session id of 64 characters and an answer of 1000 characters are accepted', async () => {
    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId: 's'.repeat(64), answer: '1'.repeat(1000) });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'incorrect' });
  });

  test('the sessions live in the application: two actions of one session id meet the same session', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('רמז ראשון');
    llm.queueMessage('רמז שני');
    const app = createApp({ llm });

    await request(app).post(actionsOfEquation).send({ action: 'help', sessionId });
    const response = await request(app).post(actionsOfEquation).send({ action: 'help', sessionId });

    expect(response.body).toMatchObject({ helpLevel: 2 });
  });

  test('another session id and another application start at help level 0', async () => {
    const llm = createFakeLlm();
    llm.queueMessage('רמז');
    llm.queueMessage('רמז');
    llm.queueMessage('רמז');
    const app = createApp({ llm });
    await request(app).post(actionsOfEquation).send({ action: 'help', sessionId });

    const otherSession = await request(app)
      .post(actionsOfEquation)
      .send({ action: 'help', sessionId: 'another-session' });
    const otherApplication = await request(createApp({ llm }))
      .post(actionsOfEquation)
      .send({ action: 'help', sessionId });

    expect(otherSession.body).toMatchObject({ helpLevel: 1 });
    expect(otherApplication.body).toMatchObject({ helpLevel: 1 });
  });
});

describe('bad_request, 400', () => {
  test.each([
    ['sessionId is missing', { action: 'help' }],
    ['sessionId is not a string', { action: 'help', sessionId: 17 }],
    ['sessionId is empty', { action: 'help', sessionId: '' }],
    ['sessionId has 65 characters', { action: 'help', sessionId: 's'.repeat(65) }],
    ['action is missing', { sessionId }],
    ['action is unknown', { action: 'solve', sessionId }],
    ['the answer is missing', { action: 'answer', sessionId }],
    ['the answer is not a string', { action: 'answer', sessionId, answer: 5 }],
    ['the answer is empty', { action: 'answer', sessionId, answer: '' }],
    ['the answer is only spaces', { action: 'answer', sessionId, answer: '   ' }],
    ['the answer has 1001 characters', { action: 'answer', sessionId, answer: '1'.repeat(1001) }],
    ['the body is a list', [{ action: 'help', sessionId }]],
  ])('when %s', async (_name, body) => {
    const llm = createFakeLlm();

    const response = await request(createApp({ llm })).post(actionsOfEquation).send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'bad_request' });
    expect(llm.callCount).toBe(0);
  });

  test('when there is no body', async () => {
    const response = await request(createApp({ llm: null })).post(actionsOfEquation);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'bad_request' });
  });

  test('when the body is not JSON', async () => {
    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .set('Content-Type', 'application/json')
      .send('{ "action": "help", ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'bad_request' });
  });

  test('when the body is JSON that is not an object', async () => {
    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .set('Content-Type', 'application/json')
      .send('"help"');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'bad_request' });
  });

  test('when the body is too large', async () => {
    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId, answer: '1'.repeat(200_000) });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: 'bad_request' });
  });
});

describe('the other error codes', () => {
  test('exercise_not_found, 404: no exercise has this id', async () => {
    const response = await request(createApp({ llm: null }))
      .post('/api/exercises/no-such-exercise/actions')
      .send({ action: 'help', sessionId });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'exercise_not_found' });
  });

  test('the exercise is looked up before the body is read: 404 comes before 400', async () => {
    const response = await request(createApp({ llm: null }))
      .post('/api/exercises/no-such-exercise/actions')
      .send({ action: 'solve' });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'exercise_not_found' });
  });

  test('exercise_solved, 409: an action on an exercise that is already solved', async () => {
    const app = createApp({ llm: null });
    const firstResponse = await request(app)
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId, answer: '5' });

    const secondResponse = await request(app)
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId, answer: '5' });

    expect(firstResponse.body).toEqual({
      status: 'correct',
      message: correctMessage,
      helpLevel: 0,
    });
    expect(secondResponse.status).toBe(409);
    expect(secondResponse.body).toEqual({ error: 'exercise_solved' });
  });

  test('assistant_unavailable, 503: a help click with no LLM', async () => {
    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .send({ action: 'help', sessionId });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'assistant_unavailable' });
  });

  test('assistant_unavailable, 503: an answer that only the LLM can check, and the call fails', async () => {
    const llm = createFakeLlm();
    llm.queueFailure();

    const response = await request(createApp({ llm }))
      .post('/api/exercises/animal-1/actions')
      .send({ action: 'answer', sessionId, answer: 'My cat is small.' });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'assistant_unavailable' });
    expect(console.error).toHaveBeenCalledTimes(1);
    expect(console.error).toHaveBeenCalledWith('The LLM call failed: Error, no http status');
  });

  test.each([
    ['get', '/api/nope'],
    ['post', '/api/exercises'],
    ['get', actionsOfEquation],
    ['get', '/api/exercises/equation-1'],
    ['get', '/api'],
  ] as const)('not_found, 404: %s %s is no route of the API', async (method, path) => {
    const response = await request(createApp({ llm: null }))[method](path);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'not_found' });
  });

  test('an answer with a blocked word is answered 200 with the status `inappropriate`, also with no key', async () => {
    const response = await request(createApp({ llm: null }))
      .post('/api/exercises/animal-1/actions')
      .send({ action: 'answer', sessionId, answer: 'my dog is an idiot' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'inappropriate',
      message: 'בואו נשמור על שפה מכבדת. כתבו את התשובה שלכם לתרגיל.',
      helpLevel: 0,
    });
  });

  test('server_error, 500: the body is exactly the code, with no text of the exception', async () => {
    const exception = new Error('the secret text of the exception');
    // The engine throws: the validator is the one part of it that a test can reach from here.
    vi.spyOn(mathSubject, 'checkAnswer').mockImplementation(() => {
      throw exception;
    });

    const response = await request(createApp({ llm: null }))
      .post(actionsOfEquation)
      .send({ action: 'answer', sessionId, answer: '5' });

    expect(response.status).toBe(500);
    expect(response.text).toBe('{"error":"server_error"}');
    expect(console.error).toHaveBeenCalledWith(exception);
  });
});
