import { HttpErrorResponse } from '@angular/common/http';

/** Any failed API call, in one shape the UI can show. */
export interface ApiError {
  /** The HTTP status, or 0 when no response arrived. */
  readonly status: number;
  /** A message for the user. */
  readonly message: string;
  /** Field name → message, from the Problem Details `errors` object. Empty when there is none. */
  readonly fieldErrors: Readonly<Record<string, string>>;
}

export const UNREACHABLE_MESSAGE =
  "Can't reach the server. Check that the backend is running on port 8080.";
export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Turns a failed call into an {@link ApiError}. A 4xx response with an RFC 9457 Problem Details
 * body gives its `detail` and `errors`; anything else gets a generic message.
 */
export function toApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: 0, message: GENERIC_ERROR_MESSAGE, fieldErrors: {} };
  }
  if (error.status === 0) {
    return { status: 0, message: UNREACHABLE_MESSAGE, fieldErrors: {} };
  }
  const problem = readProblemDetails(error.error);
  if (error.status >= 400 && error.status < 500 && problem) {
    return { status: error.status, message: problem.detail, fieldErrors: problem.errors };
  }
  return { status: error.status, message: GENERIC_ERROR_MESSAGE, fieldErrors: {} };
}

function readProblemDetails(
  body: unknown,
): { detail: string; errors: Record<string, string> } | null {
  if (typeof body !== 'object' || body === null) {
    return null;
  }
  const { detail, errors } = body as { detail?: unknown; errors?: unknown };
  if (typeof detail !== 'string') {
    return null;
  }
  return { detail, errors: readFieldErrors(errors) };
}

function readFieldErrors(errors: unknown): Record<string, string> {
  if (typeof errors !== 'object' || errors === null) {
    return {};
  }
  return Object.fromEntries(
    Object.entries(errors).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}
