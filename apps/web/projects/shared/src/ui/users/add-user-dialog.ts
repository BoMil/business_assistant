import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { AddTenantUserRequest, UserRole } from '../../api/identity.models';
import { Notifier } from '../errors/notifier';
import { FieldErrorPipe } from '../forms/field-error.pipe';

export interface AddUserDialogData {
  /** Roles the caller may give the new user; the form starts on `Member`. */
  roles: UserRole[];
  /** Creates the user (`POST /tenants/{id}/users` or `POST /users`). */
  add: (body: AddTenantUserRequest) => Observable<unknown>;
}

/**
 * Add-user form. Closes with `true` once the user is created.
 * Uses the app's `users.fields.*`, `users.roles.*`, `users.add.*` and `common.*` translation keys.
 */
@Component({
  selector: 'lib-add-user-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
    FieldErrorPipe,
  ],
  templateUrl: './add-user-dialog.html',
  styles: `
    form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--ba-space-2) var(--ba-space-3);
      padding-top: var(--ba-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddUserDialog {
  private readonly data = inject<AddUserDialogData>(MAT_DIALOG_DATA);
  private readonly notifier = inject(Notifier);
  private readonly dialogRef = inject<MatDialogRef<AddUserDialog, boolean>>(MatDialogRef);

  protected readonly roles = this.data.roles;
  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: 'Member' as UserRole,
  });
  protected readonly showPassword = signal(false);
  protected readonly saving = signal(false);

  protected submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.saving.set(true);
    this.data
      .add({
        ...value,
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        email: value.email.trim(),
        phoneNumber: value.phoneNumber.trim(),
      })
      .subscribe({
        next: () => {
          this.notifier.success('users.add.added', { name: value.firstName });
          this.dialogRef.close(true);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notifier.error(error, this.form.controls);
        },
      });
  }
}
