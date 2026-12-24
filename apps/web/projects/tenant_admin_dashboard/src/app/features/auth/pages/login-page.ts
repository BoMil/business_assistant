import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { applyFieldErrors, ProblemMessage, problemMessage, toProblemDetails } from 'shared/core';
import { FieldErrorPipe, Notifier } from 'shared/ui';
import { AuthService } from '../../../core/auth/auth.service';

/**
 * Sign-in. A 400 (wrong credentials, deactivated account or tenant) shows the server's message inline. The portal guard
 * decides access after sign-in; it sends a Member back here with `?reason=noAccess`.
 */
@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    TranslocoPipe,
    FieldErrorPipe,
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly notifier = inject(Notifier);

  readonly reason = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  private readonly alert = linkedSignal<ProblemMessage | null>(() =>
    this.reason() === 'noAccess' ? { key: 'auth.noAccess' } : null,
  );
  protected readonly alertKey = computed(() => {
    const alert = this.alert();
    return alert && 'key' in alert ? alert.key : null;
  });
  protected readonly alertText = computed(() => {
    const alert = this.alert();
    return alert && 'text' in alert ? alert.text : null;
  });

  protected submit(): void {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }
    const { email, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.alert.set(null);
    this.auth.login(email, password).subscribe({
      next: () => void this.router.navigateByUrl('/').finally(() => this.submitting.set(false)),
      error: (error: unknown) => {
        this.submitting.set(false);
        if (error instanceof HttpErrorResponse && error.status === 400) {
          const problem = toProblemDetails(error);
          applyFieldErrors(problem, this.form.controls);
          this.alert.set(problemMessage(problem));
        } else {
          this.notifier.error(error);
        }
      },
    });
  }
}
