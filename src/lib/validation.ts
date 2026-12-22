import { z } from 'zod';
import type { Hook } from '@hono/zod-validator';
import type { Env } from 'hono';
import { ApiError } from './errors';

// Shared zValidator hook: every invalid body, param or query answers with the contract's 400
export const onInvalid: Hook<unknown, Env, string> = (result) => {
  if (!result.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', z.prettifyError(result.error));
  }
};

export const idParam = z.object({ id: z.uuid() });
