import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { Notifier } from 'shared/ui';
import { firebaseForm } from '../data/tenant-forms';
import { TenantsApi } from '../../../core/tenants/tenants.api';
import { FirebaseFields } from './firebase-fields';

/** Firebase config status and a form to set/replace it. The stored values are never shown (the API never returns them). */
@Component({
  selector: 'app-tenant-firebase',
  imports: [ReactiveFormsModule, MatButtonModule, MatIconModule, TranslocoPipe, FirebaseFields],
  templateUrl: './tenant-firebase.html',
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ba-space-2);
      margin-bottom: var(--ba-space-2);
    }
    .head .card-title {
      margin: 0 auto 0 0;
    }
    .hint {
      margin: 0 0 var(--ba-space-3);
      color: var(--ba-text-muted);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: var(--ba-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantFirebase {
  private readonly api = inject(TenantsApi);
  private readonly notifier = inject(Notifier);

  readonly slug = input.required<string>();
  readonly configured = input.required<boolean>();
  readonly saved = output();

  protected readonly form = firebaseForm(inject(NonNullableFormBuilder));
  protected readonly editing = signal(false);
  protected readonly saving = signal(false);

  protected cancel(): void {
    this.form.reset();
    this.editing.set(false);
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.setFirebaseConfig(this.slug(), this.form.getRawValue()).subscribe({
      next: () => {
        this.saving.set(false);
        this.cancel();
        this.notifier.success('tenants.firebase.saved');
        this.saved.emit();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifier.error(error, this.form.controls);
      },
    });
  }
}
