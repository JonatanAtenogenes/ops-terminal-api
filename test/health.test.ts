import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app';
import { fakeRepositories } from './fakes';

describe('GET /health', () => {
  it('returns ok status', async () => {
    const res = await createApp(fakeRepositories()).request('/health');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});
