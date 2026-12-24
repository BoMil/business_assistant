import { HttpErrorResponse } from '@angular/common/http';
import { FormControl } from '@angular/forms';
import { applyFieldErrors, problemMessage, toProblemDetails } from './problem-details';

function httpError(status: number, error: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error });
}

describe('ProblemDetails mapping', () => {
  it('reads title and errors from the response body', () => {
    const problem = toProblemDetails(
      httpError(400, { title: 'Failed', status: 400, errors: { Name: ['Name is required'] } }),
    );

    expect(problem).toEqual({
      status: 400,
      title: 'Failed',
      errors: { Name: ['Name is required'] },
    });
  });

  it('handles a response without a body and non-HTTP errors', () => {
    expect(toProblemDetails(httpError(500))).toEqual({ status: 500 });
    expect(toProblemDetails(new Error('boom'))).toEqual({ status: 0 });
  });

  it.each([
    [{ status: 400, title: 'x', errors: { Name: ['y'] } }, { key: 'errors.validation' }],
    [{ status: 0 }, { key: 'errors.network' }],
    [{ status: 403, title: 'Forbidden' }, { key: 'errors.forbidden' }],
    [{ status: 404, title: 'Tenant not found' }, { key: 'errors.notFound' }],
    [{ status: 503 }, { key: 'errors.server' }],
    [
      { status: 400, title: "Email 'a@b.c' is already registered." },
      { text: "Email 'a@b.c' is already registered." },
    ],
    [{ status: 400 }, { key: 'errors.unknown' }],
  ])('message for %o', (problem, expected) => {
    expect(problemMessage(problem)).toEqual(expected);
  });

  it('puts field errors on the matching controls, case-insensitively', () => {
    const ownerEmail = new FormControl('');
    const name = new FormControl('');
    const untouched = new FormControl('');

    applyFieldErrors(
      {
        status: 400,
        errors: {
          OwnerEmail: ['A valid OwnerEmail is required'],
          name: ['Name is required', 'second'],
          Unknown: ['ignored'],
        },
      },
      { ownerEmail, name, untouched },
    );

    expect(ownerEmail.getError('server')).toBe('A valid OwnerEmail is required');
    expect(ownerEmail.touched).toBe(true);
    expect(name.getError('server')).toBe('Name is required');
    expect(untouched.errors).toBeNull();
  });
});
