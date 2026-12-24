import { inject, Pipe, PipeTransform } from '@angular/core';
import { LanguageService } from '../../core/i18n/language.service';

/** Date in the active language's format (`sr` → Cyrillic month names). Impure so it follows language changes. */
@Pipe({ name: 'localDate', pure: false })
export class LocalDatePipe implements PipeTransform {
  private readonly language = inject(LanguageService);
  private lang = '';
  private format!: Intl.DateTimeFormat;

  transform(value: string): string {
    if (this.lang !== this.language.active()) {
      this.lang = this.language.active();
      this.format = new Intl.DateTimeFormat(this.lang, { dateStyle: 'medium' });
    }
    return this.format.format(new Date(value));
  }
}
