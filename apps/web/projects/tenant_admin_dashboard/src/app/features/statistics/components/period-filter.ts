import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
} from '@angular/forms';
import { DateAdapter, ErrorStateMatcher, provideNativeDateAdapter } from '@angular/material/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { addDays } from '../../../core/dates/dates';
import {
  dayCount,
  GROUP_BYS,
  MAX_DAYS,
  Period,
  periodParams,
  PeriodKey,
  PRESETS,
  withinLimits,
} from '../data/period';

/** The range input's group: start and end (inclusive) at most 5 × 366 days apart, the backend's limit. */
function maxRange(group: AbstractControl): ValidationErrors | null {
  const { start, end } = group.value as { start: Date | null; end: Date | null };
  return start && end && dayCount(start, addDays(end, 1)) > MAX_DAYS ? { maxRange: true } : null;
}

/** Puts the end input in the error state for the group's `maxRange` too, so its `mat-error` shows. */
const rangeErrors: ErrorStateMatcher = {
  isErrorState: (control) =>
    !!control && (!!control.parent?.hasError('maxRange') || (control.invalid && control.touched)),
};

/** Preset or custom date range, and the grouping of the chart. Emits the query params to merge into the URL. */
@Component({
  selector: 'app-period-filter',
  imports: [
    ReactiveFormsModule,
    MatButtonToggleModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatSelectModule,
    TranslocoPipe,
  ],
  providers: [provideNativeDateAdapter()],
  template: `
    <div class="filters">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'statistics.period.label' | transloco }}</mat-label>
        <mat-select [value]="period().key" (valueChange)="select($event)">
          <!-- The trigger re-renders with the page, so it stays translated when translations load late. -->
          <mat-select-trigger>{{
            'statistics.period.' + period().key | transloco
          }}</mat-select-trigger>
          @for (key of keys; track key) {
            <mat-option [value]="key">{{ 'statistics.period.' + key | transloco }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      @if (period().key === 'custom') {
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'statistics.period.range' | transloco }}</mat-label>
          <mat-date-range-input [formGroup]="range" [rangePicker]="picker" [min]="min" [max]="max">
            <input
              matStartDate
              formControlName="start"
              [placeholder]="'statistics.period.start' | transloco"
              (dateChange)="applyRange()"
            />
            <input
              matEndDate
              formControlName="end"
              [errorStateMatcher]="rangeErrors"
              [placeholder]="'statistics.period.end' | transloco"
              (dateChange)="applyRange()"
            />
          </mat-date-range-input>
          <mat-datepicker-toggle matIconSuffix [for]="picker" />
          <mat-date-range-picker #picker />
          @if (range.hasError('maxRange')) {
            <mat-error>{{ 'statistics.period.tooLong' | transloco }}</mat-error>
          }
        </mat-form-field>
      }
      <mat-button-toggle-group
        hideSingleSelectionIndicator
        [value]="period().groupBy"
        [attr.aria-label]="'statistics.groupBy.label' | transloco"
        (change)="paramsChange.emit({ groupBy: $event.value })"
      >
        @for (groupBy of groupBys; track groupBy) {
          <mat-button-toggle [value]="groupBy">
            {{ 'statistics.groupBy.' + groupBy | transloco }}
          </mat-button-toggle>
        }
      </mat-button-toggle-group>
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ba-space-3);
      margin-bottom: var(--ba-space-3);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeriodFilter {
  readonly period = input.required<Period>();
  readonly paramsChange = output<Record<string, string | null>>();

  protected readonly keys: PeriodKey[] = [...PRESETS, 'custom'];
  protected readonly groupBys = GROUP_BYS;
  // A local 2000-01-02 is on or after 2000-01-01 UTC in every time zone.
  protected readonly min = new Date(2000, 0, 2);
  protected readonly max = new Date(2099, 11, 31);
  protected readonly rangeErrors = rangeErrors;
  protected readonly range = new FormGroup(
    {
      start: new FormControl<Date | null>(null),
      end: new FormControl<Date | null>(null),
    },
    { validators: maxRange },
  );

  constructor() {
    const adapter = inject(DateAdapter);
    const language = inject(LanguageService);
    effect(() => adapter.setLocale(language.active()));
    // The picker shows the inclusive last day of the current period.
    effect(() => {
      const { start, end } = this.period();
      this.range.setValue({ start, end: addDays(end, -1) }, { emitEvent: false });
    });
  }

  protected select(key: PeriodKey): void {
    // Switching to custom starts from the period on screen.
    this.paramsChange.emit(periodParams(key, this.period()));
  }

  /** Emits only a complete range the backend accepts (the picker's own min/max/order errors count as invalid). */
  protected applyRange(): void {
    const { start, end } = this.range.getRawValue();
    if (start && end && this.range.valid && withinLimits(start, addDays(end, 1))) {
      this.paramsChange.emit(periodParams('custom', { start, end: addDays(end, 1) }));
    }
  }
}
