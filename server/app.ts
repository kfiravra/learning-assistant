import path from 'node:path';
import express from 'express';
import type { ErrorRequestHandler, Express } from 'express';
import type { ErrorResponse, HealthResponse } from '../shared/api';

// Starts at this file, not at the working directory, so the server finds the build from anywhere.
const clientBuildFolder = path.join(import.meta.dirname, '../client/dist/client/browser');

export function createApp({ llmAvailable }: { llmAvailable: boolean }): Express {
  const app = express();

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', llm: llmAvailable } satisfies HealthResponse);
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
