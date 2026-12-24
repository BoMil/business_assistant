import { inject, Pipe, PipeTransform } from '@angular/core';
import { ValidationErrors } from '@angular/forms';
import { TranslocoService } from '@jsverse/transloco';

/**
 * Text for a control's first error: `validation.<errorKey>` from the translations, or the server's message (`server`).
 * Impure so it follows language changes.
 */
@Pipe({ name: 'fieldError', pure: false })
export class FieldErrorPipe implements PipeTransform {
  private readonly transloco = inject(TranslocoService);

  transform(errors: ValidationErrors | null): string {
    const [key, value] = Object.entries(errors ?? {})[0] ?? [];
    // Before the translations arrive there is nothing to show; the page re-renders once they load.
    if (
      !key ||
      !Object.keys(this.transloco.getTranslation(this.transloco.getActiveLang())).length
    ) {
      return '';
    }
    if (key === 'server') return value as string;
    if (key === 'minlength') {
      return this.transloco.translate('validation.minlength', {
        min: (value as { requiredLength: number }).requiredLength,
      });
    }
    if (key === 'maxlength') {
      return this.transloco.translate('validation.maxlength', {
        max: (value as { requiredLength: number }).requiredLength,
      });
    }
    return this.transloco.translate(`validation.${key}`);
  }
}
