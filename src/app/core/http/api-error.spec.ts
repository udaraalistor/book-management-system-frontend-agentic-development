import { HttpErrorResponse } from '@angular/common/http';

import { GENERIC_ERROR_MESSAGE, toApiError, UNREACHABLE_MESSAGE } from './api-error';

function httpError(status: number, body: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: body, url: 'http://localhost:8080/api/books' });
}

describe('toApiError', () => {
  it('reports an unreachable server for status 0', () => {
    expect(toApiError(httpError(0))).toEqual({
      status: 0,
      message: UNREACHABLE_MESSAGE,
      fieldErrors: {},
    });
  });

  it('uses the detail and errors of a 400 Problem Details body', () => {
    const body = {
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      detail: 'Validation failed',
      errors: { title: 'Title is required.', price: 'Price cannot be negative.' },
    };

    expect(toApiError(httpError(400, body))).toEqual({
      status: 400,
      message: 'Validation failed',
      fieldErrors: { title: 'Title is required.', price: 'Price cannot be negative.' },
    });
  });

  it('keeps the isbn field error of a 409', () => {
    const body = {
      detail: 'A book with ISBN 9780132350884 already exists',
      errors: { isbn: 'A book with this ISBN already exists.' },
    };

    expect(toApiError(httpError(409, body)).fieldErrors).toEqual({
      isbn: 'A book with this ISBN already exists.',
    });
  });

  it('uses the detail of a 404 and has no field errors', () => {
    expect(toApiError(httpError(404, { detail: 'Book with id 42 not found' }))).toEqual({
      status: 404,
      message: 'Book with id 42 not found',
      fieldErrors: {},
    });
  });

  it('ignores field errors that are not text', () => {
    const body = { detail: 'Validation failed', errors: { title: 'Title is required.', price: 3 } };

    expect(toApiError(httpError(400, body)).fieldErrors).toEqual({ title: 'Title is required.' });
  });

  it('gives a generic message for a 5xx, even with Problem Details', () => {
    expect(toApiError(httpError(500, { detail: 'Unexpected error' }))).toEqual({
      status: 500,
      message: GENERIC_ERROR_MESSAGE,
      fieldErrors: {},
    });
  });

  it('gives a generic message for a 4xx whose body is not Problem Details', () => {
    expect(toApiError(httpError(403, 'Invalid CORS request')).message).toBe(GENERIC_ERROR_MESSAGE);
  });

  it('gives a generic message for an error that is not an HTTP error', () => {
    expect(toApiError(new TypeError('boom'))).toEqual({
      status: 0,
      message: GENERIC_ERROR_MESSAGE,
      fieldErrors: {},
    });
  });
});
