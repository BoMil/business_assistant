import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Like `Validators.required`, but whitespace-only also fails. Error key `required`, so the same message shows. */
export function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { required: true };
}
