import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { GroupBy } from '../data/period';
import { PeriodBar } from '../data/statistics';

const LABEL: Record<GroupBy, Intl.DateTimeFormatOptions> = {
  day: { day: 'numeric', month: 'short', year: 'numeric' },
  week: { day: 'numeric', month: 'short', year: 'numeric' },
  month: { month: 'long', year: 'numeric' },
};

/** Charged (light bar) with net on top (dark bar) per period, and the net amount on the right. */
@Component({
  selector: 'app-period-bars',
  imports: [TranslocoPipe],
  template: `
    <ul class="bars">
      @for (row of rows(); track row.periodStart) {
        <li class="row">
          <span class="period">{{ row.label }}</span>
          <span
            class="track"
            role="img"
            [attr.aria-label]="
              ('statistics.kpi.charged' | transloco) +
              ' ' +
              row.revenue +
              ', ' +
              ('statistics.kpi.net' | transloco) +
              ' ' +
              row.net
            "
          >
            <span class="bar charged" [style.width.%]="row.revenueWidth"></span>
            <span class="bar net" [style.width.%]="row.netWidth"></span>
          </span>
          <span class="amount ba-figure" [class.negative]="row.negative">{{ row.net }}</span>
        </li>
      }
    </ul>
    <p class="legend">
      <span><i class="swatch charged"></i>{{ 'statistics.kpi.charged' | transloco }}</span>
      <span><i class="swatch net"></i>{{ 'statistics.kpi.net' | transloco }}</span>
    </p>
  `,
  styles: `
    .bars {
      display: grid;
      gap: var(--ba-space-2);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(96px, 160px) minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--ba-space-3);
    }
    .period {
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
    }
    .track {
      position: relative;
      height: var(--ba-space-3);
      border-radius: var(--ba-radius-sm);
      background: var(--ba-surface-muted);
      overflow: hidden;
    }
    .bar {
      position: absolute;
      inset: 0 auto 0 0;
      border-radius: var(--ba-radius-sm);
    }
    .charged {
      background: color-mix(in srgb, var(--ba-primary) 40%, transparent);
    }
    .net {
      background: var(--ba-primary);
    }
    .amount {
      min-width: calc(3 * var(--ba-space-5));
      font-weight: var(--ba-weight-semibold);
      text-align: end;
      &.negative {
        color: var(--ba-error);
      }
    }
    .legend {
      display: flex;
      gap: var(--ba-space-3);
      margin: var(--ba-space-3) 0 0;
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
      span {
        display: inline-flex;
        align-items: center;
        gap: var(--ba-space-1);
      }
    }
    .swatch {
      width: var(--ba-text-xs);
      height: var(--ba-text-xs);
      border-radius: var(--ba-radius-sm);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PeriodBars {
  readonly bars = input.required<PeriodBar[]>();
  readonly groupBy = input.required<GroupBy>();
  readonly money = input.required<Intl.NumberFormat>();

  private readonly language = inject(LanguageService);

  protected readonly rows = computed(() => {
    const label = new Intl.DateTimeFormat(this.language.active(), LABEL[this.groupBy()]);
    const money = this.money();
    return this.bars().map((bar) => ({
      ...bar,
      label: label.format(new Date(bar.periodStart)),
      revenue: money.format(bar.revenue),
      net: money.format(bar.net),
      negative: bar.net < 0,
    }));
  });
}
