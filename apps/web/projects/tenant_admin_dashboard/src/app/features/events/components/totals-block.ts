import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Totals } from '../data/totals';

/** Assets value, the cost split, charged, all costs and net of one transaction. `colorNet` paints the net by sign. */
@Component({
  selector: 'app-totals-block',
  imports: [TranslocoPipe],
  template: `
    @let t = totals();
    <dl class="totals ba-figure">
      @for (row of rows; track row.key) {
        <div
          [class.strong]="row.strong"
          [class.positive]="row.key === 'net' && colorNet() && t.net > 0"
          [class.negative]="row.key === 'net' && colorNet() && t.net < 0"
        >
          <dt>{{ 'events.totals.' + row.key | transloco }}</dt>
          <dd>{{ money().format(t[row.key]) }}</dd>
        </div>
      }
    </dl>
  `,
  styles: `
    .totals {
      display: grid;
      gap: var(--ba-space-2);
      max-width: 420px;
      margin: 0;
    }
    div {
      display: flex;
      justify-content: space-between;
      gap: var(--ba-space-3);
    }
    dt {
      color: var(--ba-text-muted);
    }
    dd {
      margin: 0;
    }
    .strong {
      padding-top: var(--ba-space-2);
      border-top: 1px solid var(--ba-border);
      font-weight: var(--ba-weight-semibold);
    }
    .positive dd {
      color: var(--ba-success);
    }
    .negative dd {
      color: var(--ba-error);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TotalsBlock {
  readonly totals = input.required<Totals>();
  readonly money = input.required<Intl.NumberFormat>();
  readonly colorNet = input(true);

  protected readonly rows: { key: keyof Totals; strong?: boolean }[] = [
    { key: 'assetsValue' },
    { key: 'includedCosts' },
    { key: 'notIncludedCosts' },
    { key: 'charged', strong: true },
    { key: 'costsTotal' },
    { key: 'net', strong: true },
  ];
}
