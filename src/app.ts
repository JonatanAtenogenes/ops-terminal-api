import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import type { Repositories } from './repositories';
import { requireApiKey } from './lib/auth';
import { ApiError, errorBody } from './lib/errors';
import { projectRoutes } from './routes/projects';
import { taskRoutes } from './routes/tasks';
import { reportRoutes } from './routes/report';

export function createApp(repos: Repositories, apiKey: string) {
  const app = new Hono();

  // Logs method, path, status and duration for every request
  app.use(logger());

  // Lightweight endpoint to verify the service is up (used by Render health checks)
  app.get('/health', (c) => c.json({ status: 'ok' }));

  // Registered after /health on purpose: Hono runs handlers in order, so /health answers before
  // this check and stays public, while every other route (and unknown ones) needs the key
  app.use('*', requireApiKey(apiKey));

  app.route('/projects', projectRoutes(repos));
  app.route('/', taskRoutes(repos));
  app.route('/', reportRoutes(repos));

  app.notFound((c) =>
    c.json(
      errorBody(
        'ROUTE_NOT_FOUND',
        `Route ${c.req.method} ${c.req.path} does not exist.`,
      ),
      404,
    ),
  );

  app.onError((err, c) => {
    if (err instanceof ApiError) {
      return c.json(errorBody(err.code, err.message), err.status);
    }

    // Hono throws HTTPException 400 for a body that is not valid JSON
    if (err instanceof HTTPException && err.status === 400) {
      return c.json(
        errorBody('VALIDATION_ERROR', 'The request body is not valid JSON.'),
        400,
      );
    }

    // Unexpected failures are logged in full but never leak details to the client
    console.error(err);
    return c.json(
      errorBody('INTERNAL_ERROR', 'Something went wrong on the server.'),
      500,
    );
  });

  return app;
}
