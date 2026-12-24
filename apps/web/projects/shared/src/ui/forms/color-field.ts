import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { map, merge, startWith, switchMap } from 'rxjs';
import { FieldErrorPipe } from './field-error.pipe';

/** `#RRGGBB`, as the backend expects. Error key `hexColor` (`validation.hexColor` in the app's translations). */
export function hexColorValidator(control: AbstractControl<string>): ValidationErrors | null {
  return /^#[0-9A-Fa-f]{6}$/.test(control.value) ? null : { hexColor: true };
}

/**
 * Hex color: a native color picker and a `#RRGGBB` text field kept in sync through one control. Only the text field is
 * a form directive: a view change of one directive does not reach a second directive on the same control.
 * The picker's accessible name is `colorField.picker` from the shared translations.
 */
@Component({
  selector: 'lib-color-field',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, TranslocoPipe, FieldErrorPipe],
  template: `
    <mat-form-field appearance="outline">
      <mat-label>{{ label() | transloco }}</mat-label>
      <input
        #picker
        matIconPrefix
        type="color"
        class="picker"
        [value]="state().value"
        [disabled]="state().disabled"
        [attr.aria-label]="'colorField.picker' | transloco: { label: label() | transloco }"
        (input)="pick(picker.value)"
      />
      <input matInput maxlength="7" [formControl]="control()" />
      <mat-error>{{ control().errors | fieldError }}</mat-error>
    </mat-form-field>
  `,
  styles: `
    mat-form-field {
      width: 100%;
    }
    .picker {
      width: 28px;
      height: 28px;
      margin: 0 var(--ba-space-2) 0 var(--ba-space-3);
      padding: 0;
      border: 1px solid var(--ba-border);
      border-radius: var(--ba-radius-sm);
      background: none;
      cursor: pointer;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorField {
  readonly control = input.required<FormControl<string>>();
  /** Translation key. */
  readonly label = input.required<string>();

  /** The control's value and disabled state, for the picker. */
  protected readonly state = toSignal(
    toObservable(this.control).pipe(
      switchMap((c) =>
        merge(c.valueChanges, c.statusChanges).pipe(
          startWith(null),
          map(() => ({ value: c.value, disabled: c.disabled })),
        ),
      ),
    ),
    { initialValue: { value: '', disabled: false } },
  );

  protected pick(hex: string): void {
    this.control().setValue(hex);
    this.control().markAsDirty();
  }
}
