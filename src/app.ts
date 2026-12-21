import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { ApiError, errorBody } from './lib/errors';

export function createApp() {
  const app = new Hono();

  // Logs method, path, status and duration for every request
  app.use(logger());

  // Lightweight endpoint to verify the service is up (used by Render health checks)
  app.get('/health', (c) => c.json({ status: 'ok' }));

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

    // Unexpected failures are logged in full but never leak details to the client
    console.error(err);
    return c.json(
      errorBody('INTERNAL_ERROR', 'Something went wrong on the server.'),
      500,
    );
  });

  return app;
}
