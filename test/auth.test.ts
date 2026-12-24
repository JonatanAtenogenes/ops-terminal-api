import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app';
import { fakeRepositories, TEST_API_KEY } from './fakes';

describe('X-API-Key', () => {
  const app = createApp(fakeRepositories(), TEST_API_KEY);

  it('keeps /health public, without a key', async () => {
    const res = await app.request('/health');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });

  it('answers 401 UNAUTHORIZED when the key is missing', async () => {
    const res = await app.request('/projects');

    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('UNAUTHORIZED');
  });

  it('answers 401 UNAUTHORIZED when the key is wrong', async () => {
    const res = await app.request('/projects', {
      headers: { 'X-API-Key': 'not-the-key' },
    });

    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('UNAUTHORIZED');
  });

  it('answers 401 for unknown routes without a key, so routes are not revealed', async () => {
    const res = await app.request('/nope');

    expect(res.status).toBe(401);
  });

  it('lets the request through with the right key', async () => {
    const res = await app.request('/projects', {
      headers: { 'X-API-Key': TEST_API_KEY },
    });

    expect(res.status).toBe(200);
  });
});
