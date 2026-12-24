import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { FieldErrorPipe, Notifier } from 'shared/ui';
import { notBlank } from '../../../core/forms/validators';
import { LocationField } from '../../../core/location/location-field';
import { locationFields, locationOf } from '../../../core/location/location';
import { ClientsApi } from '../data/clients.api';
import { Client } from '../../../core/business/business.models';
import { ClientRequest } from '../data/clients.models';

/**
 * Create (`data` null) or edit a client. The location is optional (Google Places search); without a configured Maps key
 * the field keeps the current one unchanged. Closes with `true` once saved.
 */
@Component({
  selector: 'app-client-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoPipe,
    FieldErrorPipe,
    LocationField,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ (client ? 'clients.edit' : 'clients.add') | transloco }}
    </h2>
    <mat-dialog-content>
      <form id="client" class="form" [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline" class="wide">
          <mat-label>{{ 'clients.fields.name' | transloco }}</mat-label>
          <input matInput maxlength="200" formControlName="name" />
          <mat-error>{{ form.controls.name.errors | fieldError }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'clients.fields.phoneNumber' | transloco }}</mat-label>
          <input matInput type="tel" maxlength="20" formControlName="phoneNumber" />
          <mat-error>{{ form.controls.phoneNumber.errors | fieldError }}</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>{{ 'clients.fields.email' | transloco }}</mat-label>
          <input matInput type="email" autocomplete="off" maxlength="200" formControlName="email" />
          <mat-error>{{ form.controls.email.errors | fieldError }}</mat-error>
        </mat-form-field>
        <app-location-field class="wide" label="clients.fields.address" [(value)]="location" />
        <mat-form-field appearance="outline" class="wide">
          <mat-label>{{ 'clients.fields.description' | transloco }}</mat-label>
          <textarea matInput rows="3" maxlength="1000" formControlName="description"></textarea>
          <mat-error>{{ form.controls.description.errors | fieldError }}</mat-error>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="saving()">
        {{ 'common.cancel' | transloco }}
      </button>
      <button mat-flat-button type="submit" form="client" [disabled]="saving()">
        {{ 'common.save' | transloco }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--ba-space-2) var(--ba-space-3);
      padding-top: var(--ba-space-2);
    }
    .wide {
      grid-column: 1 / -1;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientDialog {
  protected readonly client = inject<Client | null>(MAT_DIALOG_DATA);
  private readonly api = inject(ClientsApi);
  private readonly notifier = inject(Notifier);
  private readonly dialogRef = inject<MatDialogRef<ClientDialog, boolean>>(MatDialogRef);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.client?.name ?? '', [notBlank, Validators.maxLength(200)]],
    phoneNumber: [this.client?.phoneNumber ?? '', [notBlank, Validators.maxLength(20)]],
    email: [
      this.client?.email ?? '',
      [Validators.required, Validators.email, Validators.maxLength(200)],
    ],
    description: [this.client?.description ?? '', Validators.maxLength(1000)],
  });
  protected readonly location = signal(this.client ? locationOf(this.client) : null);
  protected readonly saving = signal(false);

  protected submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const body: ClientRequest = {
      name: value.name.trim(),
      phoneNumber: value.phoneNumber.trim(),
      email: value.email.trim(),
      description: value.description.trim() || null,
      ...locationFields(this.location()),
    };
    this.saving.set(true);
    const request: Observable<unknown> = this.client
      ? this.api.update(this.client.id, body)
      : this.api.create(body);
    request.subscribe({
      next: () => {
        this.notifier.success(this.client ? 'clients.saved' : 'clients.added', {
          name: body.name,
        });
        this.dialogRef.close(true);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifier.error(error, this.form.controls);
      },
    });
  }
}
