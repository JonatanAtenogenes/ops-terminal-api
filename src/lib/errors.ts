import type { ContentfulStatusCode } from 'hono/utils/http-status';

// Stable, machine-readable codes; clients branch on these, never on the message
export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'ROUTE_NOT_FOUND'
  | 'PROJECT_NOT_FOUND'
  | 'TASK_NOT_FOUND'
  | 'PROJECT_NAME_TAKEN'
  | 'TASK_ALREADY_DONE'
  | 'INVALID_TIMEZONE'
  | 'UNAUTHORIZED'
  | 'INTERNAL_ERROR';

export interface ErrorBody {
  error: {
    code: ErrorCode;
    message: string;
  };
}

// Thrown by routes and services for any expected failure; the app turns it into an ErrorBody
export class ApiError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function errorBody(code: ErrorCode, message: string): ErrorBody {
  return { error: { code, message } };
}
