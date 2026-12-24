import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { formatLocalDate } from '../../../core/dates/dates';
import { Transaction } from '../../../core/tenant/transactions';
import { addMonths, eventsByDay, Month, monthGrid, weekdayNames } from '../data/calendar';

/** Month grid (Monday first) with the events on each day they span, coloured by status; emits the month to show. */
@Component({
  selector: 'app-events-calendar',
  imports: [MatButtonModule, MatIconModule, MatTooltipModule, RouterLink, TranslocoPipe],
  template: `
    <div class="header">
      <h3 class="card-title title">{{ title() }}</h3>
      <div class="nav">
        <button
          mat-icon-button
          type="button"
          [matTooltip]="'events.calendar.previous' | transloco"
          [attr.aria-label]="'events.calendar.previous' | transloco"
          (click)="monthChange.emit(shift(-1))"
        >
          <mat-icon>chevron_left</mat-icon>
        </button>
        <button mat-stroked-button type="button" (click)="monthChange.emit(current())">
          {{ 'events.calendar.today' | transloco }}
        </button>
        <button
          mat-icon-button
          type="button"
          [matTooltip]="'events.calendar.next' | transloco"
          [attr.aria-label]="'events.calendar.next' | transloco"
          (click)="monthChange.emit(shift(1))"
        >
          <mat-icon>chevron_right</mat-icon>
        </button>
      </div>
    </div>

    <div class="table-wrap">
      <div class="grid" [class.loading]="loading()">
        @for (name of weekdays(); track $index) {
          <div class="weekday" aria-hidden="true">{{ name }}</div>
        }
        @for (day of days(); track day.getTime()) {
          @let inMonth = day.getMonth() === month().month;
          <div class="day" [class.outside]="!inMonth" [class.today]="day.getTime() === todayTime">
            <time class="date" [attr.datetime]="isoDate(day)"
              ><span aria-hidden="true">{{ day.getDate() }}</span
              ><span class="ba-visually-hidden">{{ dayLabel().format(day) }}</span></time
            >
            @if (inMonth) {
              @for (e of byDay()[day.getDate() - 1]; track e.id) {
                <a
                  class="status-chip event"
                  [class.primary]="e.status === 'InProgress'"
                  [class.warning]="e.status === 'Pending'"
                  [class.error]="e.status === 'Canceled'"
                  [routerLink]="['/events', e.id]"
                  [matTooltip]="e.title + ' · ' + ('transactions.statuses.' + e.status | transloco)"
                  [attr.aria-label]="
                    e.title + ', ' + ('transactions.statuses.' + e.status | transloco)
                  "
                  ><span class="event-title">{{ e.title }}</span></a
                >
              }
            }
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--ba-space-2);
      margin-bottom: var(--ba-space-3);
    }
    .title {
      margin: 0;
      text-transform: capitalize;
    }
    .nav {
      display: flex;
      align-items: center;
      gap: var(--ba-space-1);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(7, minmax(96px, 1fr));
      border-top: 1px solid var(--ba-border);
      border-left: 1px solid var(--ba-border);
    }
    .loading {
      opacity: 0.6;
    }
    .weekday,
    .day {
      border-right: 1px solid var(--ba-border);
      border-bottom: 1px solid var(--ba-border);
    }
    .weekday {
      padding: var(--ba-space-1) var(--ba-space-2);
      color: var(--ba-text-muted);
      font-size: var(--ba-text-xs);
      font-weight: var(--ba-weight-medium);
      text-transform: capitalize;
    }
    .day {
      display: flex;
      flex-direction: column;
      gap: var(--ba-space-1);
      min-width: 0;
      min-height: 96px;
      padding: var(--ba-space-1);
    }
    .outside {
      background: var(--ba-surface-muted);
    }
    .date {
      align-self: flex-end;
      padding: 0 var(--ba-space-1);
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
    }
    .today .date {
      border-radius: var(--ba-radius-full);
      background: var(--ba-primary);
      color: var(--ba-on-primary);
    }
    .event {
      max-width: 100%;
      box-sizing: border-box;
      border-radius: var(--ba-radius-sm);
      text-decoration: none;
    }
    .event:hover,
    .event:focus-visible {
      text-decoration: underline;
    }
    .event-title {
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventsCalendar {
  readonly month = input.required<Month>();
  readonly events = input.required<Transaction[]>();
  readonly loading = input(false);
  readonly monthChange = output<Month>();

  private readonly language = inject(LanguageService);
  private readonly today = new Date();
  protected readonly todayTime = new Date(
    this.today.getFullYear(),
    this.today.getMonth(),
    this.today.getDate(),
  ).getTime();

  protected readonly days = computed(() => monthGrid(this.month()).flat());
  protected readonly byDay = computed(() => eventsByDay(this.events(), this.month()));
  protected readonly weekdays = computed(() => weekdayNames(this.language.active()));
  protected readonly title = computed(() =>
    new Intl.DateTimeFormat(this.language.active(), { month: 'long', year: 'numeric' }).format(
      new Date(this.month().year, this.month().month, 1),
    ),
  );
  protected readonly dayLabel = computed(
    () => new Intl.DateTimeFormat(this.language.active(), { dateStyle: 'full' }),
  );
  protected readonly current = () => ({
    year: this.today.getFullYear(),
    month: this.today.getMonth(),
  });

  protected readonly isoDate = formatLocalDate;

  protected shift(months: number): Month {
    return addMonths(this.month(), months);
  }
}
