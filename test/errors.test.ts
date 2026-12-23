import { describe, it, expect, vi } from 'vitest';
import { createApp } from '../src/app';
import { ApiError } from '../src/lib/errors';
import { fakeRepositories, TEST_API_KEY } from './fakes';

const AUTH = { 'X-API-Key': TEST_API_KEY };

describe('error contract', () => {
  it('answers unknown routes with 404 and ROUTE_NOT_FOUND', async () => {
    const app = createApp(fakeRepositories(), TEST_API_KEY);

    const res = await app.request('/nope', { headers: AUTH });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route GET /nope does not exist.',
      },
    });
  });

  it('turns an ApiError into its status and error body', async () => {
    const app = createApp(fakeRepositories(), TEST_API_KEY);
    app.get('/fail', () => {
      throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Project not found.');
    });

    const res = await app.request('/fail', { headers: AUTH });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: 'PROJECT_NOT_FOUND', message: 'Project not found.' },
    });
  });

  it('hides unexpected errors behind a generic 500', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const app = createApp(fakeRepositories(), TEST_API_KEY);
    app.get('/crash', () => {
      throw new Error('connection string leaked');
    });

    const res = await app.request('/crash', { headers: AUTH });
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong on the server.',
      },
    });
    expect(JSON.stringify(body)).not.toContain('connection string');
    expect(consoleError).toHaveBeenCalled();

    consoleError.mockRestore();
  });
});
