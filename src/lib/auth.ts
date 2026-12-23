import { createHash, timingSafeEqual } from 'node:crypto';
import { createMiddleware } from 'hono/factory';
import { ApiError } from './errors';

// Hashing first gives both values the same length, which timingSafeEqual requires
function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

// Every request must carry the API key; the comparison takes the same time whether it matches or not
export function requireApiKey(apiKey: string) {
  const expected = sha256(apiKey);

  return createMiddleware(async (c, next) => {
    const provided = c.req.header('X-API-Key');

    if (!provided || !timingSafeEqual(sha256(provided), expected)) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Missing or invalid API key.');
    }

    await next();
  });
}
