import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';
import { TranslocoPipe } from '@jsverse/transloco';
import { TenantUser, UserRole } from 'shared/api';
import { Notifier } from 'shared/ui';
import { ROLES } from '../data/user-permissions';
import { UsersApi } from '../data/users.api';

/** Picks a new role for `data` (Owner only). Closes with `true` once the role is changed. */
@Component({
  selector: 'app-change-role-dialog',
  imports: [MatButtonModule, MatDialogModule, MatRadioModule, TranslocoPipe],
  template: `
    <h2 mat-dialog-title>
      {{ 'users.role.title' | transloco: { name: user.firstName + ' ' + user.lastName } }}
    </h2>
    <mat-dialog-content>
      <mat-radio-group
        class="roles"
        [attr.aria-label]="'users.fields.role' | transloco"
        [value]="role()"
        (change)="role.set($event.value)"
      >
        @for (r of roles; track r) {
          <mat-radio-button [value]="r">
            <span class="label">{{ 'users.roles.' + r | transloco }}</span>
            <span class="hint">{{ 'users.roleHint.' + r | transloco }}</span>
          </mat-radio-button>
        }
      </mat-radio-group>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="saving()">
        {{ 'common.cancel' | transloco }}
      </button>
      <button
        mat-flat-button
        type="button"
        [disabled]="saving() || role() === user.role"
        (click)="save()"
      >
        {{ 'common.save' | transloco }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .roles {
      display: flex;
      flex-direction: column;
      gap: var(--ba-space-1);
    }
    .label {
      display: block;
      font-weight: var(--ba-weight-medium);
    }
    .hint {
      display: block;
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangeRoleDialog {
  protected readonly user = inject<TenantUser>(MAT_DIALOG_DATA);
  private readonly api = inject(UsersApi);
  private readonly notifier = inject(Notifier);
  private readonly dialogRef = inject<MatDialogRef<ChangeRoleDialog, boolean>>(MatDialogRef);

  protected readonly roles = ROLES;
  protected readonly role = signal<UserRole>(this.user.role);
  protected readonly saving = signal(false);

  protected save(): void {
    this.saving.set(true);
    this.api.changeRole(this.user.id, this.role()).subscribe({
      next: () => {
        this.notifier.success('users.role.changed', { name: this.user.firstName });
        this.dialogRef.close(true);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifier.error(error);
      },
    });
  }
}
