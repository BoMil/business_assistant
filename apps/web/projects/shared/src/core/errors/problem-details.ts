import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl } from '@angular/forms';

/** Backend error body: `{ title, status, errors? }`; `errors` (field → messages) only on a validation 400. */
export interface ProblemDetails {
  status: number;
  title?: string;
  errors?: Record<string, string[]>;
}

/** Snackbar text: a translation key, or the server's own `title` when it is the only explanation. */
export type ProblemMessage = { key: string } | { text: string };

export function toProblemDetails(error: unknown): ProblemDetails {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: 0 };
  }
  const body = (typeof error.error === 'object' && error.error) || {};
  const { title, errors } = body as Partial<ProblemDetails>;
  return { status: error.status, title, errors };
}

export function problemMessage(problem: ProblemDetails): ProblemMessage {
  if (problem.errors) return { key: 'errors.validation' };
  if (problem.status === 0) return { key: 'errors.network' };
  if (problem.status === 403) return { key: 'errors.forbidden' };
  if (problem.status === 404) return { key: 'errors.notFound' };
  if (problem.status >= 500) return { key: 'errors.server' };
  return problem.title ? { text: problem.title } : { key: 'errors.unknown' };
}

/**
 * Puts each `errors` entry on the control with the same name (case-insensitive, so `OwnerEmail` matches `ownerEmail`)
 * as a `server` error holding the first message.
 */
export function applyFieldErrors(
  problem: ProblemDetails,
  controls: Record<string, AbstractControl>,
): void {
  const byName = new Map(Object.entries(controls).map(([name, c]) => [name.toLowerCase(), c]));
  for (const [field, messages] of Object.entries(problem.errors ?? {})) {
    const control = byName.get(field.toLowerCase());
    if (control && messages.length) {
      control.setErrors({ ...control.errors, server: messages[0] });
      control.markAsTouched();
    }
  }
}
