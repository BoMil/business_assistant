import { inject, Injectable } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslocoService } from '@jsverse/transloco';
import {
  applyFieldErrors,
  problemMessage,
  toProblemDetails,
} from '../../core/errors/problem-details';

/**
 * Snackbar feedback. `error` also puts validation messages on the given form controls.
 * Uses the app's `errors.*` and `common.close` translation keys.
 */
@Injectable({ providedIn: 'root' })
export class Notifier {
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);

  success(key: string, params?: Record<string, unknown>): void {
    this.open(this.transloco.translate(key, params));
  }

  error(error: unknown, controls?: Record<string, AbstractControl>): void {
    const problem = toProblemDetails(error);
    if (controls) {
      applyFieldErrors(problem, controls);
    }
    const message = problemMessage(problem);
    this.open('key' in message ? this.transloco.translate(message.key) : message.text);
  }

  private open(message: string): void {
    this.snackBar.open(message, this.transloco.translate('common.close'), { duration: 6000 });
  }
}
