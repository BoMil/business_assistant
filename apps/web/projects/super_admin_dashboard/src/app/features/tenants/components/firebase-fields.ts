import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { FieldErrorPipe } from 'shared/ui';
import { FirebaseForm } from '../data/tenant-forms';

/** Firebase project config inputs. Values are write-only: the backend never returns them. */
@Component({
  selector: 'app-firebase-fields',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, TranslocoPipe, FieldErrorPipe],
  template: `
    <div class="grid" [formGroup]="form()">
      @for (key of keys; track key) {
        <mat-form-field appearance="outline">
          <mat-label>{{ 'tenants.firebase.fields.' + key | transloco }}</mat-label>
          <input matInput autocomplete="off" [formControlName]="key" />
          <mat-error>{{ form().controls[key].errors | fieldError }}</mat-error>
        </mat-form-field>
      }
      <mat-form-field appearance="outline" class="wide" subscriptSizing="dynamic">
        <mat-label>{{ 'tenants.firebase.fields.serviceAccountJson' | transloco }}</mat-label>
        <textarea matInput rows="6" formControlName="serviceAccountJson"></textarea>
        <mat-hint>{{ 'tenants.firebase.serviceAccountHint' | transloco }}</mat-hint>
        <mat-error>{{ form().controls.serviceAccountJson.errors | fieldError }}</mat-error>
      </mat-form-field>
    </div>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: var(--ba-space-2) var(--ba-space-3);
    }
    .wide {
      grid-column: 1 / -1;
    }
    textarea {
      font-family: var(--ba-font-mono);
      font-size: var(--ba-text-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirebaseFields {
  readonly form = input.required<FirebaseForm>();

  protected readonly keys = [
    'androidApiKey',
    'androidAppId',
    'projectId',
    'messagingSenderId',
    'storageBucket',
  ] as const;
}
