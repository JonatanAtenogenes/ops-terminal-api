import { createMiddleware } from 'hono/factory';
import { ApiError } from './errors';
import { isValidTimeZone } from './dates';

export type TimeZoneEnv = { Variables: { timeZone: string } };

// Routes that depend on "today" require the client's IANA time zone in X-Timezone
export const requireTimeZone = createMiddleware<TimeZoneEnv>(
  async (c, next) => {
    const timeZone = c.req.header('X-Timezone');

    if (!timeZone) {
      throw new ApiError(
        400,
        'INVALID_TIMEZONE',
        'The X-Timezone header is required, for example America/Mexico_City.',
      );
    }
    if (!isValidTimeZone(timeZone)) {
      throw new ApiError(
        400,
        'INVALID_TIMEZONE',
        `"${timeZone}" is not a valid IANA time zone.`,
      );
    }

    c.set('timeZone', timeZone);
    await next();
  },
);
