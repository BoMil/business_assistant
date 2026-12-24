import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { Kpi } from '../data/statistics';

/** KPI cards: value, optional change against the previous period, and how the value is made up. Skeletons until loaded. */
@Component({
  selector: 'app-kpi-cards',
  imports: [MatIconModule, TranslocoPipe],
  template: `
    <section class="kpis">
      @for (kpi of cards(); track kpi.label.key) {
        <article class="ba-card kpi">
          <p class="label">{{ kpi.label.key | transloco }}</p>
          <p class="value ba-figure">{{ kpi.value }}</p>
          @if (kpi.trend; as t) {
            <p class="meta">
              @if (t.percent === null) {
                <span>{{ 'statistics.kpi.noPrevious' | transloco }}</span>
              } @else {
                <span
                  class="trend ba-figure"
                  [class.good]="t.good === true"
                  [class.bad]="t.good === false"
                >
                  <mat-icon>{{ t.icon }}</mat-icon
                  >{{ t.percent }}
                </span>
                <span>{{ 'statistics.kpi.vsPrevious' | transloco }}</span>
              }
            </p>
          }
          <p class="note">
            @for (note of kpi.notes; track $index) {
              @if (!$first) {
                <span aria-hidden="true"> · </span>
              }
              <span>{{ note.key | transloco: note.params }}</span>
            }
          </p>
        </article>
      } @empty {
        @for (i of [1, 2, 3, 4]; track i) {
          <div class="ba-card"><div class="ba-skeleton skeleton"></div></div>
        }
      }
    </section>
  `,
  styles: `
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: var(--ba-space-3);
      margin-bottom: var(--ba-space-3);
    }
    .label,
    .meta,
    .note {
      margin: 0;
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
    }
    .value {
      margin: var(--ba-space-1) 0 var(--ba-space-2);
      font-size: var(--ba-text-2xl);
      font-weight: var(--ba-weight-semibold);
      overflow-wrap: anywhere;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ba-space-1);
    }
    .trend {
      display: inline-flex;
      align-items: center;
      gap: var(--ba-space-1);
      font-weight: var(--ba-weight-semibold);
      &.good {
        color: var(--ba-success);
      }
      &.bad {
        color: var(--ba-error);
      }
      .mat-icon {
        width: 18px;
        height: 18px;
        font-size: 18px;
      }
    }
    .note {
      margin-top: var(--ba-space-2);
      padding-top: var(--ba-space-2);
      border-top: 1px solid var(--ba-border);
    }
    .skeleton {
      height: 92px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KpiCards {
  /** Undefined until loaded (skeletons). */
  readonly cards = input<Kpi[]>();
}
