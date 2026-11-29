import path from 'node:path';
import express from 'express';
import type { ErrorRequestHandler, Express } from 'express';
import type {
  AssistantResponse,
  ErrorResponse,
  HealthResponse,
  PublicExercise,
  StudentAction,
} from '../shared/api';
import { handleAction } from './engine/engine';
import type { ActionRefusal } from './engine/engine';
import type { Llm } from './engine/llm';
import { createSessions } from './engine/session';
import { findExercise, subjects } from './subjects/index';

// Starts at this file, not at the working directory, so the server finds the build from anywhere.
const clientBuildFolder = path.join(import.meta.dirname, '../client/dist/client/browser');

/** The limits of ARCHITECTURE.md section 6. */
const longestSessionId = 64;
const longestAnswer = 1000;

const httpStatusOfRefusal: Record<ActionRefusal, number> = {
  exercise_solved: 409,
  assistant_unavailable: 503,
};

/**
 * The body of a request is `unknown` until it is checked here. null when it is no student action
 * of the contract. An answer is trimmed, so one of spaces only is empty.
 */
function readStudentAction(body: unknown): StudentAction | null {
  if (typeof body !== 'object' || body === null || !('sessionId' in body) || !('action' in body)) {
    return null;
  }
  const { sessionId, action } = body;
  if (typeof sessionId !== 'string' || sessionId === '' || sessionId.length > longestSessionId) {
    return null;
  }
  if (action === 'help') {
    return { action, sessionId };
  }
  if (action === 'answer' && 'answer' in body && typeof body.answer === 'string') {
    const answer = body.answer.trim();
    return answer === '' || answer.length > longestAnswer ? null : { action, sessionId, answer };
  }
  return null;
}

/** The application is built from what it is given: the LLM, or null when there is no key. */
export function createApp({ llm }: { llm: Llm | null }): Express {
  const app = express();
  // Made here and not in a module: every application, and so every test, has sessions of its own.
  const sessions = createSessions();

  app.use(express.json());

  // Only express.json() stands before this handler, so what arrives here is a body that is not
  // JSON or is too large: a mistake of the request, not of the server.
  const bodyErrorHandler: ErrorRequestHandler = (_error, _req, res, _next) => {
    res.status(400).json({ error: 'bad_request' } satisfies ErrorResponse);
  };
  app.use(bodyErrorHandler);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', llm: llm !== null } satisfies HealthResponse);
  });

  app.get('/api/exercises', (_req, res) => {
    // Field by field and never by spreading: an exercise also holds what must not leave the server.
    const publicExercises = subjects.flatMap((subject) =>
      subject.exercises.map((exercise): PublicExercise => ({
        id: exercise.id,
        subjectId: subject.id,
        subjectName: subject.name,
        title: exercise.title,
        instructions: exercise.instructions,
      })),
    );
    res.json(publicExercises);
  });

  app.post('/api/exercises/:id/actions', async (req, res) => {
    // The exercise first: a wrong address is 404 whatever the body holds.
    const exerciseWithSubject = findExercise(req.params.id);
    if (exerciseWithSubject === null) {
      res.status(404).json({ error: 'exercise_not_found' } satisfies ErrorResponse);
      return;
    }
    const action = readStudentAction(req.body);
    if (action === null) {
      res.status(400).json({ error: 'bad_request' } satisfies ErrorResponse);
      return;
    }

    const outcome = await handleAction({ ...exerciseWithSubject, sessions, llm, action });
    switch (outcome.type) {
      case 'response':
        res.json(outcome.assistantResponse satisfies AssistantResponse);
        return;
      case 'refusal':
        res
          .status(httpStatusOfRefusal[outcome.reason])
          .json({ error: outcome.reason } satisfies ErrorResponse);
        return;
      default: {
        const unknownOutcome: never = outcome;
        throw new Error(`An outcome that the route does not know: ${String(unknownOutcome)}`);
      }
    }
  });

  // Before the client build: an /api path must never get the page.
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'not_found' } satisfies ErrorResponse);
  });

  app.use(express.static(clientBuildFolder));

  // A route of the Angular application, such as /exercise/:id, exists in the browser only.
  // `root` and not a full path: Express 5 answers 404 for a full path with a hidden folder in it,
  // and a clone or a git worktree can live under one.
  app.get('/{*splat}', (_req, res) => {
    res.sendFile('index.html', { root: clientBuildFolder });
  });

  // Four parameters make this the error handler. Nothing of the exception goes to the browser.
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ error: 'server_error' } satisfies ErrorResponse);
  };
  app.use(errorHandler);

  return app;
}
